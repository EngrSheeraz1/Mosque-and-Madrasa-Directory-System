import type { ErrorRequestHandler } from 'express';
import { MulterError } from 'multer';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

/**
 * Centralized error handler. Produces the consistent `{ message, errors? }`
 * envelope for every error and never leaks stack traces to the client.
 * Unexpected errors are logged server-side and reported as a generic 500 in
 * production.
 *
 * Must keep four parameters so Express recognizes it as error middleware.
 */
function isMongoDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Zod validation errors that reach the handler directly.
  if (err instanceof ZodError) {
    res.status(400).json({
      message: 'Validation failed',
      errors: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      message: err.message,
      ...(err.details !== undefined ? { errors: err.details } : {}),
    });
    return;
  }

  // Multer upload errors (e.g. file too large, unexpected field).
  if (err instanceof MulterError) {
    res.status(400).json({ message: err.message });
    return;
  }

  // Mongoose schema validation (second line of defense behind Zod).
  if (err instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      message: 'Validation failed',
      errors: Object.values(err.errors).map((e) => ({ path: e.path, message: e.message })),
    });
    return;
  }

  // Bad ObjectId / cast failure.
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ message: `Invalid value for ${err.path}` });
    return;
  }

  // Unique-index violation (e.g. duplicate admin email).
  if (isMongoDuplicateKeyError(err)) {
    res.status(409).json({ message: 'A record with that value already exists.' });
    return;
  }

  // Unexpected (non-operational) error — log the full detail on the server only.
  // eslint-disable-next-line no-console
  console.error('[error]', err);

  const isProduction = process.env.NODE_ENV === 'production';
  const message =
    !isProduction && err instanceof Error && err.message ? err.message : 'Internal Server Error';

  res.status(500).json({ message });
};
