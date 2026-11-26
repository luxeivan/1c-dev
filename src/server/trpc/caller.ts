import { getServerSession } from 'next-auth';

import { logger } from '@/lib/logger';
import { authOptions } from '@/server/auth/options';
import { prisma } from '@/server/db';
import { appRouter } from '@/server/trpc/router';

/**
 * Серверный tRPC-вызыватель для RSC: та же логика, что в API-роуте,
 * но без HTTP-хопа и с уже прочитанной сессией.
 */
export async function createServerCaller() {
  const session = await getServerSession(authOptions);

  return appRouter.createCaller({
    session,
    db: prisma,
    ip: 'internal',
    logger,
  });
}
