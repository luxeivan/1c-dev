export type AppErrorCode =
  | 'EMAIL_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'INACTIVE_USER'
  | 'RATE_LIMITED'
  | 'FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'VALIDATION';

const STATUS_BY_CODE: Record<AppErrorCode, number> = {
  EMAIL_TAKEN: 409,
  INVALID_CREDENTIALS: 401,
  INACTIVE_USER: 403,
  RATE_LIMITED: 429,
  FORBIDDEN: 403,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  VALIDATION: 400,
};

/** Доменная ошибка: код + безопасное для клиента сообщение. */
export class AppError extends Error {
  readonly code: AppErrorCode;

  readonly httpStatus: number;

  constructor(code: AppErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.httpStatus = STATUS_BY_CODE[code];
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
