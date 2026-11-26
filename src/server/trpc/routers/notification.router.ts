import { z } from 'zod';

import { listNotifications, markNotificationsRead } from '@/server/services/notification.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { protectedProcedure, router } from '@/server/trpc/trpc';

const markReadSchema = z.object({ ids: z.array(z.string().min(1)).max(100).optional() });

export const notificationRouter = router({
  /** Уведомления текущего пользователя (история toast-сообщений, §4.2). */
  list: protectedProcedure.query(async ({ ctx }) => {
    try {
      return await listNotifications(ctx.user.id);
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  markRead: protectedProcedure.input(markReadSchema).mutation(async ({ ctx, input }) => {
    try {
      return await markNotificationsRead(ctx.user.id, input.ids);
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
