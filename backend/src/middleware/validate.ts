import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../utils/AppError';

/**
 * Reusable Zod request validator. The schema validates an object shaped as
 * `{ body, query, params }` (any subset). Validated/coerced values are written
 * back onto the request so downstream handlers consume trusted data. On failure
 * it forwards a 400 `AppError` carrying per-field details to the error handler.
 */
export function validate(schema: z.ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        // strip the leading body/query/params segment for a cleaner field path
        path: issue.path.slice(1).join('.') || issue.path.join('.'),
        message: issue.message,
      }));
      next(new AppError('Validation failed', 400, errors));
      return;
    }

    const data = result.data as {
      body?: unknown;
      query?: unknown;
      params?: unknown;
    };

    if (data.body !== undefined) req.body = data.body;
    if (data.query !== undefined) req.query = data.query as Request['query'];
    if (data.params !== undefined) req.params = data.params as Request['params'];

    next();
  };
}
