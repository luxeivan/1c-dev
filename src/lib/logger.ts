import { pino, type Logger } from 'pino';

const level = process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'production' ? 'info' : 'debug');

const isProduction = process.env.NODE_ENV === 'production';

const transport = isProduction
  ? undefined
  : {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss.l',
        ignore: 'pid,hostname',
      },
    };

export const logger: Logger = pino({
  level,
  ...(transport === undefined ? {} : { transport }),
  redact: {
    paths: ['password', 'passwordHash', 'token', 'secret', 'authorization', 'req.headers.cookie'],
    censor: '[redacted]',
  },
});
