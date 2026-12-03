import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';

/**
 * Catch-all for unmatched routes. Forwards a 404 `AppError` to the central
 * error handler so the response uses the same JSON envelope as every other error.
 */
export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}
