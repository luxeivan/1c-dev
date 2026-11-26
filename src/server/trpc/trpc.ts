import type { Role } from '@prisma/client';
import { initTRPC, TRPCError } from '@trpc/server';

import { AppError } from '@/server/errors';
import type { Context } from '@/server/trpc/context';

const t = initTRPC.context<Context>().create({
  errorFormatter({ shape, error }) {
    const cause = error.cause;

    if (cause instanceof AppError) {
      return {
        ...shape,
        message: cause.message,
        data: { ...shape.data, appCode: cause.code },
      };
    }

    return shape;
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;
export const middleware = t.middleware;

export type AuthedUser = { id: string; email: string; name: string; role: Role };

const requireUser = middleware(({ ctx, next }) => {
  const user = ctx.session?.user;

  if (user === undefined || user.id === '') {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Требуется вход в систему' });
  }

  return next({
    ctx: {
      ...ctx,
      user: {
        id: user.id,
        email: user.email ?? '',
        name: user.name ?? '',
        role: user.role,
      } satisfies AuthedUser,
    },
  });
});

const requireAdmin = middleware(({ ctx, next }) => {
  if (ctx.session?.user?.role !== 'ADMIN') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Доступно только администратору' });
  }

  return next({ ctx });
});

export const protectedProcedure = t.procedure.use(requireUser);
export const adminProcedure = protectedProcedure.use(requireAdmin);
