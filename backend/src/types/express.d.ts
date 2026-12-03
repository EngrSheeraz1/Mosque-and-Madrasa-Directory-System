import type { AdminDocument } from '../models/admin.model';

/**
 * Augment Express's Request with the authenticated admin attached by
 * `requireAuth`. The admin is loaded without `passwordHash` (schema `select: false`).
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      admin?: AdminDocument;
    }
  }
}

export {};
