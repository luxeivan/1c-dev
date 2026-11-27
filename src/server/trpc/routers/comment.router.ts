import { z } from 'zod';

import { entityCommentCreateSchema, entityRefSchema } from '@/lib/validators/entity';
import {
  commentDeleteSchema,
  commentUpdateSchema,
  COMMENT_MAX_LENGTH,
} from '@/lib/validators/task-extras';
import {
  createEntityComment,
  deleteComment,
  listEntityComments,
  toggleCommentLike,
  updateComment,
} from '@/server/services/comment.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

const commentIdSchema = z.object({ id: z.string().min(1) });

export const commentRouter = router({
  /** Комментарии сущности (Markdown), видны всем, кто видит сущность. */
  list: publicProcedure.input(entityRefSchema).query(async ({ ctx, input }) => {
    try {
      return await listEntityComments(input.entityType, input.entitySlug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  create: protectedProcedure.input(entityCommentCreateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await createEntityComment(input.entityType, input.entitySlug, input.body, {
        id: ctx.user.id,
        role: ctx.user.role,
      });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  update: protectedProcedure
    .input(commentUpdateSchema.extend({ body: z.string().trim().min(1).max(COMMENT_MAX_LENGTH) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await updateComment(input.id, input.body, { id: ctx.user.id, role: ctx.user.role });
      } catch (error) {
        throwTrpcError(error);
      }
    }),

  remove: protectedProcedure.input(commentDeleteSchema).mutation(async ({ ctx, input }) => {
    try {
      return await deleteComment(input.id, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  /** Лайк комментария (только авторизованные): поставить/снять. */
  toggleLike: protectedProcedure.input(commentIdSchema).mutation(async ({ ctx, input }) => {
    try {
      return await toggleCommentLike(input.id, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
