import type { ErrorRequestHandler } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { ApiError } from '../utils/ApiError';
import { mapPgError } from '../utils/pgErrors';
import { sendError } from '../utils/response';

interface BodyParserSyntaxError extends SyntaxError {
  status?: number;
  body?: unknown;
}

function isMalformedJsonError(error: unknown): error is BodyParserSyntaxError {
  return (
    error instanceof SyntaxError &&
    'status' in error &&
    (error as BodyParserSyntaxError).status === 400 &&
    'body' in error
  );
}

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));

    sendError(res, 400, 'Validation failed', { errors });
    return;
  }

  if (isMalformedJsonError(err)) {
    sendError(res, 400, 'Malformed JSON request body');
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File size exceeds the 5MB limit'
        : err.code === 'LIMIT_FILE_COUNT'
          ? 'Too many files uploaded (maximum 5 allowed)'
          : err.message;
    sendError(res, 400, message);
    return;
  }

  const mappedPgError = mapPgError(err);
  const resolvedError = mappedPgError ?? (err instanceof ApiError ? err : null);

  if (resolvedError) {
    if (resolvedError.statusCode >= 500) {
      logger.error({ err, method: req.method, url: req.originalUrl }, resolvedError.message);
    }

    const meta =
      resolvedError.details !== undefined ? { details: resolvedError.details } : undefined;

    sendError(res, resolvedError.statusCode, resolvedError.message, meta);
    return;
  }

  logger.error({ err, method: req.method, url: req.originalUrl }, 'Unhandled application error');

  const message =
    env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err instanceof Error
        ? err.message
        : 'Internal server error';

  sendError(res, 500, message);
};
