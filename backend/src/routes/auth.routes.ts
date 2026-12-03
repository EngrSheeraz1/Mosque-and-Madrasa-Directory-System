import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { Env } from '../config/env';
import { createAuthController } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/requireAuth';
import { validate } from '../middleware/validate';
import { loginSchema } from '../schemas/auth.schema';
import { AppError } from '../utils/AppError';

/**
 * Admin auth routes, mounted at /api/admin.
 *
 * There is deliberately NO registration/signup route — the single admin is
 * created only by the seed script.
 */
export function createAuthRouter(env: Env): Router {
  const router = Router();
  const controller = createAuthController(env);

  // Rate-limit login attempts. Kept generous under test so the suite's several
  // login calls are never throttled, while staying strict in dev/prod.
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: env.isTest ? 1000 : 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    validate: false,
    handler: (_req, _res, next) => {
      next(new AppError('Too many login attempts. Please try again later.', 429));
    },
  });

  router.post('/login', loginLimiter, validate(loginSchema), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', requireAuth(env), controller.me);

  return router;
}
