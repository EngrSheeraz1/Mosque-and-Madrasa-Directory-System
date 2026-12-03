import type { RequestHandler } from 'express';
import type { Env } from '../config/env';
import type { LoginInput } from '../schemas/auth.schema';
import { authenticateAdmin } from '../services/auth.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { signAuthToken } from '../utils/authToken';
import { clearAuthCookie, setAuthCookie } from '../utils/authCookie';

export interface AuthController {
  login: RequestHandler;
  logout: RequestHandler;
  me: RequestHandler;
}

/**
 * Auth controllers are built from the injected env (needed for JWT signing and
 * cookie options) — the same dependency-injection style as `createApp`.
 */
export function createAuthController(env: Env): AuthController {
  const login: RequestHandler = asyncHandler(async (req, res) => {
    const { email, password } = req.body as LoginInput;

    const admin = await authenticateAdmin(email, password);
    if (!admin) {
      // Generic message for BOTH unknown email and wrong password.
      throw new AppError('Invalid email or password', 401);
    }

    const { token, expiresAt } = signAuthToken(env, admin.id);
    setAuthCookie(res, env, token, expiresAt);

    res.status(200).json({ data: admin.toJSON() });
  });

  const logout: RequestHandler = asyncHandler(async (_req, res) => {
    clearAuthCookie(res, env);
    res.status(200).json({ data: { success: true } });
  });

  const me: RequestHandler = asyncHandler(async (req, res) => {
    // requireAuth guarantees req.admin is set.
    res.status(200).json({ data: req.admin!.toJSON() });
  });

  return { login, logout, me };
}
