import { PrismaClient } from '@prisma/client';

import { logger } from '@/lib/logger';

function createPrismaClient() {
  const client = new PrismaClient({
    log: [
      { level: 'warn', emit: 'event' },
      { level: 'error', emit: 'event' },
    ],
  });

  client.$on('warn', (event) => {
    logger.warn({ prisma: event.message, target: event.target }, 'Prisma warning');
  });

  client.$on('error', (event) => {
    logger.error({ prisma: event.message, target: event.target }, 'Prisma error');
  });

  return client;
}

type PrismaClientSingleton = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClientSingleton };

export const prisma: PrismaClientSingleton = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
