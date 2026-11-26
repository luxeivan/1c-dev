import {
  adminSetActiveSchema,
  adminSetRoleSchema,
  adminUserListSchema,
} from '@/lib/validators/admin';
import { listUsers, setUserActive, setUserRole } from '@/server/services/user.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, router } from '@/server/trpc/trpc';

export const userRouter = router({
  /** Пользователи (админка, §5.4). */
  list: adminProcedure.input(adminUserListSchema).query(async ({ input }) => {
    try {
      return await listUsers(input);
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  setRole: adminProcedure.input(adminSetRoleSchema).mutation(async ({ ctx, input }) => {
    try {
      return await setUserRole(input.userId, input.role, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  setActive: adminProcedure.input(adminSetActiveSchema).mutation(async ({ ctx, input }) => {
    try {
      return await setUserActive(input.userId, input.isActive, {
        id: ctx.user.id,
        role: ctx.user.role,
      });
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
