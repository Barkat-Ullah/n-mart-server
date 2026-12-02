import pino from 'pino';
import { env } from './env';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'password',
      'newPassword',
      'password_hash',
      'accessToken',
      'resetToken',
      'token',
    ],
    censor: '[REDACTED]',
  },
  base: {
    env: env.NODE_ENV,
  },
});
