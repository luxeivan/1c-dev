import { z } from 'zod';

import {
  commentCreateSchema,
  commentDeleteSchema,
  commentUpdateSchema,
} from '@/lib/validators/task-extras';
import {
  createComment,
  deleteComment,
  listComments,
  updateComment,
} from '@/server/services/comment.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

const taskSlugSchema = z.object({ taskSlug: z.string().trim().min(1) });

export const commentRouter = router({
  /** Комментарии разработки (Markdown), видны всем, кто видит разработку. */
  list: publicProcedure.input(taskSlugSchema).query(async ({ ctx, input }) => {
    try {
      return await listComments(input.taskSlug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  create: protectedProcedure.input(commentCreateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await createComment(input.taskSlug, input.body, {
        id: ctx.user.id,
        role: ctx.user.role,
      });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  update: protectedProcedure.input(commentUpdateSchema).mutation(async ({ ctx, input }) => {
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
});
