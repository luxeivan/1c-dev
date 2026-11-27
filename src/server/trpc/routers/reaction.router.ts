import { entityRefSchema } from '@/lib/validators/entity';
import {
  getReactionSummary,
  listEntityViewers,
  recordEntityView,
  toggleEntityLike,
} from '@/server/services/reaction.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

export const reactionRouter = router({
  /** Счётчики лайков и просмотров объекта. */
  summary: publicProcedure.input(entityRefSchema).query(async ({ ctx, input }) => {
    try {
      return await getReactionSummary(input.entityType, input.entitySlug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Поставить/снять лайк (только авторизованные). */
  like: protectedProcedure.input(entityRefSchema).mutation(async ({ ctx, input }) => {
    try {
      return await toggleEntityLike(input.entityType, input.entitySlug, {
        id: ctx.user.id,
        role: ctx.user.role,
      });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Отметить просмотр (одна запись на пользователя, повтор обновляет время). */
  view: protectedProcedure.input(entityRefSchema).mutation(async ({ ctx, input }) => {
    try {
      return await recordEntityView(input.entityType, input.entitySlug, {
        id: ctx.user.id,
        role: ctx.user.role,
      });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Журнал «кто и когда смотрел» (только авторизованные). */
  viewers: protectedProcedure.input(entityRefSchema).query(async ({ ctx, input }) => {
    try {
      return await listEntityViewers(input.entityType, input.entitySlug, {
        id: ctx.user.id,
        role: ctx.user.role,
      });
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
