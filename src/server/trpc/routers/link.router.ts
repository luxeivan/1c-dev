import { z } from 'zod';

import { linkCreateSchema, linkDeleteSchema, linkUpdateSchema } from '@/lib/validators/task-extras';
import { createLink, deleteLink, listTaskLinks, updateLink } from '@/server/services/link.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { protectedProcedure, publicProcedure, router } from '@/server/trpc/trpc';
import { viewerOf } from '@/server/trpc/viewer';

const taskSlugSchema = z.object({ taskSlug: z.string().trim().min(1) });

export const linkRouter = router({
  /** Ссылки разработки (Git/демо/доки/другое). */
  list: publicProcedure.input(taskSlugSchema).query(async ({ ctx, input }) => {
    try {
      return await listTaskLinks(input.taskSlug, viewerOf(ctx.session));
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  create: protectedProcedure.input(linkCreateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await createLink(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  update: protectedProcedure.input(linkUpdateSchema).mutation(async ({ ctx, input }) => {
    try {
      return await updateLink(input, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  remove: protectedProcedure.input(linkDeleteSchema).mutation(async ({ ctx, input }) => {
    try {
      return await deleteLink(input.id, { id: ctx.user.id, role: ctx.user.role });
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
