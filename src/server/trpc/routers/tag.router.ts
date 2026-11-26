import { prisma } from '@/server/db';
import { publicProcedure, router } from '@/server/trpc/trpc';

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
});
