import type { RequestHandler } from 'express';
import type { Env } from '../config/env';
import { AdminModel } from '../models/admin.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { verifyAuthToken } from '../utils/authToken';

/**
 * Protect a route: read the JWT from the configured HTTP-only cookie, verify it,
 * load the admin (without passwordHash), and attach it to `req.admin`. Any
 * missing / invalid / expired token, or a token whose admin no longer exists,
 * yields a generic 401.
 */
export function requireAuth(env: Env): RequestHandler {
  return asyncHandler(async (req, _res, next) => {
    const token: unknown = req.cookies?.[env.COOKIE_NAME];

    if (typeof token !== 'string' || token.length === 0) {
      throw new AppError('Authentication required', 401);
    }

    let sub: string;
    try {
      ({ sub } = verifyAuthToken(env, token));
    } catch {
      throw new AppError('Authentication required', 401);
    }

    const admin = await AdminModel.findById(sub);
    if (!admin) {
      throw new AppError('Authentication required', 401);
    }

    req.admin = admin;
    next();
  });
}
