import type { Session } from 'next-auth';
import { pino } from 'pino';
import { describe, expect, it } from 'vitest';

import type { Context } from '@/server/trpc/context';
import { appRouter } from '@/server/trpc/router';

const silentLogger = pino({ enabled: false });

function buildContext(session: Session | null): Context {
  return {
    session,
    db: {} as Context['db'],
    ip: '203.0.113.10',
    logger: silentLogger,
  };
}

function sessionFor(role: 'USER' | 'ADMIN'): Session {
  return {
    expires: new Date(Date.now() + 60_000).toISOString(),
    user: { id: 'user-1', email: 'user@example.com', name: 'Тест', role },
  };
}

describe('tRPC auth-guards', () => {
  it('auth.me возвращает null для гостя', async () => {
    const caller = appRouter.createCaller(buildContext(null));

    await expect(caller.auth.me()).resolves.toBeNull();
  });

  it('auth.me возвращает пользователя из сессии', async () => {
    const caller = appRouter.createCaller(buildContext(sessionFor('USER')));

    await expect(caller.auth.me()).resolves.toEqual({
      id: 'user-1',
      email: 'user@example.com',
      name: 'Тест',
      role: 'USER',
    });
  });

  it('protectedProcedure без сессии отдаёт UNAUTHORIZED', async () => {
    const caller = appRouter.createCaller(buildContext(null));

    await expect(caller.auth.sessionInfo()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('protectedProcedure с сессией отдаёт пользователя', async () => {
    const caller = appRouter.createCaller(buildContext(sessionFor('ADMIN')));
    const result = await caller.auth.sessionInfo();

    expect(result.user?.role).toBe('ADMIN');
    expect(result.maxAgeSeconds).toBe(60 * 60 * 24 * 7);
  });

  it('регистрация режет rate-limit по IP', async () => {
    const { registerRateLimiter, REGISTER_RATE_LIMIT } = await import('@/lib/security/rate-limit');
    const ip = '203.0.113.99';

    registerRateLimiter.reset();

    for (let attempt = 0; attempt < REGISTER_RATE_LIMIT.attempts; attempt += 1) {
      registerRateLimiter.consume(`register:${ip}`);
    }

    const caller = appRouter.createCaller({ ...buildContext(null), ip });

    await expect(
      caller.auth.register({ name: 'Тест', email: 'guard@example.com', password: 'password123' }),
    ).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });

    registerRateLimiter.reset();
  });
});
