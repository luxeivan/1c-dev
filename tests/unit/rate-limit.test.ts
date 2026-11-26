import { describe, expect, it } from 'vitest';

import { RateLimiter, getClientIp } from '@/lib/security/rate-limit';

function createClock(start = 0) {
  let current = start;

  return {
    now: () => current,
    advance: (ms: number) => {
      current += ms;
    },
  };
}

describe('RateLimiter', () => {
  it('пропускает ровно attempts запросов, затем блокирует', () => {
    const clock = createClock();
    const limiter = new RateLimiter({ attempts: 3, windowMs: 60_000 }, clock.now);

    expect(limiter.consume('ip').allowed).toBe(true);
    expect(limiter.consume('ip').allowed).toBe(true);
    expect(limiter.consume('ip').allowed).toBe(true);

    const blocked = limiter.consume('ip');

    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it('восстанавливает токены по времени', () => {
    const clock = createClock();
    const limiter = new RateLimiter({ attempts: 2, windowMs: 60_000 }, clock.now);

    limiter.consume('ip');
    limiter.consume('ip');
    expect(limiter.consume('ip').allowed).toBe(false);

    clock.advance(60_000);
    expect(limiter.consume('ip').allowed).toBe(true);
  });

  it('ключи изолированы друг от друга', () => {
    const clock = createClock();
    const limiter = new RateLimiter({ attempts: 1, windowMs: 60_000 }, clock.now);

    expect(limiter.consume('a').allowed).toBe(true);
    expect(limiter.consume('a').allowed).toBe(false);
    expect(limiter.consume('b').allowed).toBe(true);
  });

  it('reset освобождает лимит', () => {
    const clock = createClock();
    const limiter = new RateLimiter({ attempts: 1, windowMs: 60_000 }, clock.now);

    limiter.consume('login:1.2.3.4');
    expect(limiter.consume('login:1.2.3.4').allowed).toBe(false);

    limiter.reset('login:1.2.3.4');
    expect(limiter.consume('login:1.2.3.4').allowed).toBe(true);
  });
});

describe('getClientIp', () => {
  it('берёт первый адрес из x-forwarded-for', () => {
    const headers = new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' });

    expect(getClientIp(headers)).toBe('203.0.113.5');
  });

  it('использует x-real-ip, если forwarded нет', () => {
    expect(getClientIp(new Headers({ 'x-real-ip': '198.51.100.7' }))).toBe('198.51.100.7');
  });

  it('возвращает unknown без заголовков', () => {
    expect(getClientIp(new Headers())).toBe('unknown');
    expect(getClientIp({})).toBe('unknown');
  });

  it('понимает plain-объект заголовков', () => {
    expect(getClientIp({ 'x-forwarded-for': '1.1.1.1' })).toBe('1.1.1.1');
  });
});
