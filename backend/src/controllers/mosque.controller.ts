import type { RequestHandler } from 'express';
import {
  createMosque,
  deleteMosque,
  findNearbyMosques,
  getMosqueById,
  listMosques,
  updateMosque,
} from '../services/mosque.service';
import type {
  ListQuery,
  MosqueBody,
  MosqueIdParam,
  NearbyQuery,
} from '../schemas/mosque.schema';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { buildPaginationMeta } from '../utils/pagination';

/**
 * GET /api/mosques  and  GET /api/mosques/search
 * Shared handler — both endpoints use the same list/search service and envelope.
 * `req.query` has already been validated/coerced by the `validate` middleware.
 */
export const listMosquesHandler: RequestHandler = asyncHandler(async (req, res) => {
  const query = req.query as unknown as ListQuery;

  const { items, total } = await listMosques(query);

  res.status(200).json({
    data: items.map((mosque) => mosque.toJSON()),
    meta: buildPaginationMeta(query.page, query.limit, total),
  });
});

/** GET /api/mosques/:id — single mosque; 404 when absent (400 on bad id via schema). */
export const getMosqueHandler: RequestHandler = asyncHandler(async (req, res) => {
  const { id } = req.params as unknown as MosqueIdParam;

  const mosque = await getMosqueById(id);
  if (!mosque) {
    throw new AppError('Mosque not found', 404);
  }

  res.status(200).json({ data: mosque.toJSON() });
});

/**
 * GET /api/mosques/nearby — distance-sorted nearby mosques via `$geoNear`.
 * Registered before `/:id` so it is never captured as an id. `req.query` has
 * already been validated/coerced by the `validate` middleware.
 * Empty results return `{ data: [] }` with HTTP 200.
 */
export const nearbyMosquesHandler: RequestHandler = asyncHandler(async (req, res) => {
  const query = req.query as unknown as NearbyQuery;

  const data = await findNearbyMosques(query);

  res.status(200).json({ data });
});

/**
 * POST /api/mosques (protected) — create a mosque. `req.body` is validated;
 * `req.file` (optional) is the parsed image buffer. Cloudinary upload happens in
 * the service, only after validation succeeded. Returns 201.
 */
export const createMosqueHandler: RequestHandler = asyncHandler(async (req, res) => {
  const input = req.body as unknown as MosqueBody;

  const mosque = await createMosque(input, req.file?.buffer);

  res.status(201).json({ data: mosque.toJSON() });
});

/** PUT /api/mosques/:id (protected) — full-field update via load-then-.save(). */
export const updateMosqueHandler: RequestHandler = asyncHandler(async (req, res) => {
  const { id } = req.params as unknown as MosqueIdParam;
  const input = req.body as unknown as MosqueBody;

  const mosque = await updateMosque(id, input, req.file?.buffer);
  if (!mosque) {
    throw new AppError('Mosque not found', 404);
  }

  res.status(200).json({ data: mosque.toJSON() });
});

/** DELETE /api/mosques/:id (protected) — delete doc + best-effort image cleanup. */
export const deleteMosqueHandler: RequestHandler = asyncHandler(async (req, res) => {
  const { id } = req.params as unknown as MosqueIdParam;

  const deleted = await deleteMosque(id);
  if (!deleted) {
    throw new AppError('Mosque not found', 404);
  }

  res.status(200).json({ data: { success: true } });
});
