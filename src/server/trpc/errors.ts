import { TRPCError } from '@trpc/server';

import { isAppError } from '@/server/errors';

const CODE_MAP = {
  NOT_FOUND: 'NOT_FOUND',
  FORBIDDEN: 'FORBIDDEN',
  UNAUTHORIZED: 'UNAUTHORIZED',
  EMAIL_TAKEN: 'CONFLICT',
  RATE_LIMITED: 'TOO_MANY_REQUESTS',
  INVALID_CREDENTIALS: 'UNAUTHORIZED',
  INACTIVE_USER: 'FORBIDDEN',
  VALIDATION: 'BAD_REQUEST',
} as const;

/** Доменные ошибки → TRPCError с понятным клиенту сообщением. */
export function throwTrpcError(error: unknown): never {
  if (isAppError(error)) {
    throw new TRPCError({ code: CODE_MAP[error.code], message: error.message, cause: error });
  }

  throw error;
}
