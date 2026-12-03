import type { RequestHandler } from 'express';
import { getDashboardStats } from '../services/stats.service';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * GET /api/admin/stats (protected) — dashboard totals. Returns exactly
 * `{ data: { totalMosques, totalCities, totalMadaris } }`; no internal fields
 * (e.g. cityKey values) or query details are exposed.
 */
export const getStatsHandler: RequestHandler = asyncHandler(async (_req, res) => {
  const stats = await getDashboardStats();
  res.status(200).json({ data: stats });
});
