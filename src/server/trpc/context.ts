import { getServerSession, type Session } from 'next-auth';
import type { Logger } from 'pino';

import { logger } from '@/lib/logger';
import { getClientIp } from '@/lib/security/rate-limit';
import { authOptions } from '@/server/auth/options';
import { prisma } from '@/server/db';

export type Context = {
  session: Session | null;
  db: typeof prisma;
  ip: string;
  logger: Logger;
};

export async function createContext({ req }: { req: Request }): Promise<Context> {
  const session = await getServerSession(authOptions);

  return {
    session,
    db: prisma,
    ip: getClientIp(req.headers),
    logger,
  };
}
