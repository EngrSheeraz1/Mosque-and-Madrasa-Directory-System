import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * GET /api/health — liveness probe.
 *
 * The contract guarantees `status: "ok"` is always present. The extra fields
 * are informational only and safe to ignore.
 */
export const healthRouter = Router();

healthRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.status(200).json({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  }),
);
