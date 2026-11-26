import { prisma } from '@/server/db';
import { publicProcedure, router } from '@/server/trpc/trpc';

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
});
