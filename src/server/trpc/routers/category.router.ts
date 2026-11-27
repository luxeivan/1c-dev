import { categoryInputSchema, removeByIdSchema } from '@/lib/validators/admin';
import { prisma } from '@/server/db';
import {
  deleteCategory,
  listCategoriesForAdmin,
  saveCategory,
} from '@/server/services/category.service';
import { throwTrpcError } from '@/server/trpc/errors';
import { adminProcedure, publicProcedure, router } from '@/server/trpc/trpc';

export const categoryRouter = router({
  /** Категории (плоский список с родителем) — для фильтров и форм. */
  list: publicProcedure.query(async () => {
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        slug: true,
        parentId: true,
        _count: { select: { tasks: true } },
      },
    });

    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      parentId: category.parentId,
      tasksCount: category._count.tasks,
    }));
  }),

  /** Справочник с количеством разработок (админка). */
  adminList: adminProcedure.query(async () => {
    try {
      return await listCategoriesForAdmin();
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  save: adminProcedure.input(categoryInputSchema).mutation(async ({ input }) => {
    try {
      return await saveCategory(input);
    } catch (error) {
      throwTrpcError(error);
    }
  }),

  remove: adminProcedure.input(removeByIdSchema).mutation(async ({ input }) => {
    try {
      return await deleteCategory(input.id);
    } catch (error) {
      throwTrpcError(error);
    }
  }),
});
