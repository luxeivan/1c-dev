import { prisma } from '@/server/db';
import { publicProcedure, router } from '@/server/trpc/trpc';

export const applicationAreaRouter = router({
  /** Области применения: подтверждённые всем, свои pending — автору (§4.2). */
  list: publicProcedure.query(async ({ ctx }) => {
    const userId = ctx.session?.user?.id;

    const areas = await prisma.applicationArea.findMany({
      where:
        userId === undefined || userId === ''
          ? { isApproved: true }
          : { OR: [{ isApproved: true }, { createdById: userId }] },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true, isApproved: true },
    });

    return areas;
  }),
});
