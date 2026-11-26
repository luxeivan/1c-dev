import { fetchRequestHandler } from '@trpc/server/adapters/fetch';

import { logger } from '@/lib/logger';
import { createContext } from '@/server/trpc/context';
import { appRouter } from '@/server/trpc/router';

export const dynamic = 'force-dynamic';

async function handler(req: Request): Promise<Response> {
  return fetchRequestHandler({
    endpoint: '/api/trpc',
    req,
    router: appRouter,
    createContext: () => createContext({ req }),
    onError({ error, path }) {
      if (error.code === 'INTERNAL_SERVER_ERROR') {
        logger.error({ err: error, path }, 'tRPC: внутренняя ошибка');
      }
    },
  });
}

export { handler as GET, handler as POST };
