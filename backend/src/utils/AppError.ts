/**
 * Typed, operational application error.
 *
 * `isOperational` marks errors we anticipate and handle gracefully (bad input,
 * missing resource, unauthorized, …) as opposed to unexpected programmer/system
 * errors. The central error handler uses `statusCode` to shape the response and
 * includes `details` (e.g. per-field validation errors) as `errors` when present.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.isOperational = true;
    this.details = details;

    // Restore the prototype chain (needed when targeting ES2022 with TS).
    Object.setPrototypeOf(this, AppError.prototype);
    Error.captureStackTrace?.(this, AppError);
  }
}
