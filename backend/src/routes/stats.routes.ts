import { Router } from 'express';
import type { Env } from '../config/env';
import { getStatsHandler } from '../controllers/stats.controller';
import { requireAuth } from '../middleware/requireAuth';

/**
 * Admin stats route, mounted at /api/admin/stats.
 *
 * Protected by the existing `requireAuth` middleware (an unauthenticated request
 * → 401). Mounted as its own router so it never interferes with the auth routes
 * (/login, /logout, /me) under /api/admin.
 */
export function createStatsRouter(env: Env): Router {
  const router = Router();

  router.get('/', requireAuth(env), getStatsHandler);

  return router;
}
