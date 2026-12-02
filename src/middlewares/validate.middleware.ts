import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';

export interface RequestValidationSchema {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export function validate(schema: RequestValidationSchema): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schema.body) {
        req.body = schema.body.parse(req.body);
      }

      if (schema.params) {
        schema.params.parse(req.params);
      }

      if (schema.query) {
        schema.query.parse(req.query);
      }

      next();
    } catch (error: unknown) {
      next(error);
    }
  };
}
