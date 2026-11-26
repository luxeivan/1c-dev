import { removeByIdSchema, tagInputSchema } from '@/lib/validators/admin';
import { prisma } from '@/server/db';
import { deleteTag, listTagsForAdmin, saveTag } from '@/server/services/tag.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, publicProcedure, router } from '@/server/trpc/trpc';

export const tagRouter = router({
  /** Справочник тегов для фильтров и форм. */
  list: publicProcedure.query(async () => {
    const tags = await prisma.tag.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true, _count: { select: { tasks: true } } },
    });

    return tags.map((tag) => ({
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
      tasksCount: tag._count.tasks,
    }));
  }),

  adminList: adminProcedure.query(async () => {
    try {
      return await listTagsForAdmin();
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  save: adminProcedure.input(tagInputSchema).mutation(async ({ input }) => {
    try {
      return await saveTag(input);
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  remove: adminProcedure.input(removeByIdSchema).mutation(async ({ input }) => {
    try {
      return await deleteTag(input.id);
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
