import type { Response } from 'express';

export interface ApiResponse<T, M = Record<string, unknown>> {
  success: boolean;
  message: string;
  data: T;
  meta?: M;
}

export function sendSuccess<T, M = Record<string, unknown>>(
  res: Response,
  statusCode: number,
  message: string,
  data: T,
  meta?: M,
): void {
  const payload: ApiResponse<T, M> = {
    success: true,
    message,
    data,
    ...(meta !== undefined ? { meta } : {}),
  };

  res.status(statusCode).json(payload);
}

export function sendError<M = Record<string, unknown>>(
  res: Response,
  statusCode: number,
  message: string,
  meta?: M,
): void {
  const payload: ApiResponse<null, M> = {
    success: false,
    message,
    data: null,
    ...(meta !== undefined ? { meta } : {}),
  };

  res.status(statusCode).json(payload);
}
