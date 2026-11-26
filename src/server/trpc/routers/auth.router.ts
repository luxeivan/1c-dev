import { TRPCError } from '@trpc/server';

import { registerRateLimiter } from '@/lib/security/rate-limit';
import { passwordChangeSchema, registerSchema } from '@/lib/validators/auth';
import { isAppError } from '@/server/errors';
import { writeAuditLog } from '@/server/services/audit.service';
import { changePassword, registerUser } from '@/server/services/user.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';

export const authRouter = router({
  /** Текущий пользователь (или null для гостя). */
  me: publicProcedure.query(({ ctx }) => {
    const user = ctx.session?.user;

    if (user === undefined || user.id === '') {
      return null;
    }

    return {
      id: user.id,
      email: user.email ?? '',
      name: user.name ?? '',
      role: user.role,
    };
  }),

  /** Открытая регистрация: email + пароль (argon2id). */
  register: publicProcedure.input(registerSchema).mutation(async ({ ctx, input }) => {
    const limit = registerRateLimiter.consume(`register:${ctx.ip}`);

    if (!limit.allowed) {
      throw new TRPCError({
        code: 'TOO_MANY_REQUESTS',
        message: 'Слишком много попыток регистрации. Попробуйте через минуту.',
      });
    }

    try {
      const user = await registerUser(input);

      await writeAuditLog({
        userId: user.id,
        entityType: 'User',
        entityId: user.id,
        action: 'CREATE',
        payload: { email: user.email, via: 'registration' },
        ip: ctx.ip,
      });

      ctx.logger.info({ userId: user.id }, 'Зарегистрирован пользователь');

      return { id: user.id, email: user.email, name: user.name, role: user.role };
    } catch (error) {
      if (isAppError(error) && error.code === 'EMAIL_TAKEN') {
        throw new TRPCError({ code: 'CONFLICT', message: error.message, cause: error });
      }

      throw error;
    }
  }),

  /** Смена собственного пароля. */
  changePassword: protectedProcedure
    .input(passwordChangeSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        return await changePassword(ctx.user.id, input.currentPassword, input.newPassword);
      } catch (error) {
        throwTrpcError(error);
      }
    }),

  /** Проверка, что сессия жива и роль пришла из токена. */
  sessionInfo: protectedProcedure.query(({ ctx }) => ({
    user: ctx.session?.user ?? null,
    maxAgeSeconds: 60 * 60 * 24 * 7,
  })),
});
