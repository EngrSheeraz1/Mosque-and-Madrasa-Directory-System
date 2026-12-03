import { Router } from 'express';
import type { Env } from '../config/env';
import {
  createMosqueHandler,
  deleteMosqueHandler,
  getMosqueHandler,
  listMosquesHandler,
  nearbyMosquesHandler,
  updateMosqueHandler,
} from '../controllers/mosque.controller';
import { getMosqueGalleryHandler } from '../controllers/gallery.controller';
import { requireAuth } from '../middleware/requireAuth';
import { uploadMosqueImage } from '../middleware/upload';
import { validate } from '../middleware/validate';
import {
  createMosqueSchema,
  listQuerySchema,
  mosqueIdParamSchema,
  nearbyQuerySchema,
  updateMosqueSchema,
} from '../schemas/mosque.schema';

/**
 * Mosque routes, mounted at /api/mosques.
 *
 * ROUTE ORDER IS CRITICAL: `/search` and `/nearby` are registered before the
 * `/:id` routes so they are never captured as an `:id` value.
 *
 * Public reads: GET /, /search, /nearby, /:id.
 * Protected writes (requireAuth): POST /, PUT /:id, DELETE /:id.
 * For writes, middleware order is: requireAuth → Multer (parse only) → Zod
 * validate → controller (Cloudinary upload happens ONLY after validation).
 */
export function createMosqueRouter(env: Env): Router {
  const router = Router();

  // Public reads.
  router.get('/', validate(listQuerySchema), listMosquesHandler);
  router.get('/search', validate(listQuerySchema), listMosquesHandler);
  router.get('/nearby', validate(nearbyQuerySchema), nearbyMosquesHandler);
  // Public gallery read — the two-segment path never collides with `/:id`,
  // `/search`, or `/nearby`, but is registered here among the public reads.
  router.get('/:id/gallery', validate(mosqueIdParamSchema), getMosqueGalleryHandler);

  // Protected writes.
  router.post(
    '/',
    requireAuth(env),
    uploadMosqueImage,
    validate(createMosqueSchema),
    createMosqueHandler,
  );
  router.put(
    '/:id',
    requireAuth(env),
    uploadMosqueImage,
    validate(updateMosqueSchema),
    updateMosqueHandler,
  );
  router.delete('/:id', requireAuth(env), validate(mosqueIdParamSchema), deleteMosqueHandler);

  // Public detail — registered after /search and /nearby.
  router.get('/:id', validate(mosqueIdParamSchema), getMosqueHandler);

  return router;
}
