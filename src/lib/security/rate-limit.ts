import { RATE_LIMIT } from '@/lib/constants';

/**
 * Простой in-memory token bucket для rate-limit (MVP).
 * Ключ — обычно `<scope>:<ip>`. Состояние живёт в процессе; при горизонтальном
 * масштабировании заменяется на Redis-реализацию (Phase 2).
 */

export type RateLimitOptions = {
  /** Сколько «токенов» доступно за окно. */
  attempts: number;
  /** Длина окна в миллисекундах. */
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
};

type Bucket = {
  tokens: number;
  updatedAt: number;
};

const DEFAULT_OPTIONS: RateLimitOptions = { ...RATE_LIMIT };

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly options: RateLimitOptions = DEFAULT_OPTIONS,
    private readonly now: () => number = () => Date.now(),
  ) {}

  consume(key: string, cost = 1): RateLimitResult {
    const currentTime = this.now();
    const bucket = this.buckets.get(key);
    const capacity = this.options.attempts;

    const refilled =
      bucket === undefined
        ? capacity
        : Math.min(
            capacity,
            bucket.tokens + ((currentTime - bucket.updatedAt) / this.options.windowMs) * capacity,
          );

    if (refilled < cost) {
      const missing = cost - refilled;
      const retryAfterMs = Math.ceil((missing / capacity) * this.options.windowMs);

      this.buckets.set(key, { tokens: refilled, updatedAt: currentTime });

      return { allowed: false, remaining: 0, retryAfterMs };
    }

    const tokens = refilled - cost;
    this.buckets.set(key, { tokens, updatedAt: currentTime });

    return { allowed: true, remaining: Math.floor(tokens), retryAfterMs: 0 };
  }

  /** Полный сброс (используется после успешного логина и в тестах). */
  reset(key?: string): void {
    if (key === undefined) {
      this.buckets.clear();

      return;
    }

    this.buckets.delete(key);
  }
}

export const LOGIN_RATE_LIMIT: RateLimitOptions = { ...RATE_LIMIT };
export const REGISTER_RATE_LIMIT: RateLimitOptions = { ...RATE_LIMIT };

export const loginRateLimiter = new RateLimiter(LOGIN_RATE_LIMIT);
export const registerRateLimiter = new RateLimiter(REGISTER_RATE_LIMIT);

/** IP из заголовков прокси (nginx) или fallback. */
export function getClientIp(headers: Headers | Record<string, unknown>): string {
  const read = (name: string): string | null => {
    if (headers instanceof Headers) {
      return headers.get(name);
    }

    const value = headers[name];

    return typeof value === 'string' ? value : null;
  };

  const forwarded = read('x-forwarded-for');

  if (forwarded !== null && forwarded.trim() !== '') {
    const first = forwarded.split(',')[0]?.trim();

    if (first !== undefined && first !== '') {
      return first;
    }
  }

  return read('x-real-ip') ?? 'unknown';
}
