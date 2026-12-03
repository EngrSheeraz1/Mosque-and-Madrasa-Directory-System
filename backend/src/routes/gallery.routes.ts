import { Router } from 'express';
import type { Env } from '../config/env';
import { createGalleryHandler, deleteGalleryHandler } from '../controllers/gallery.controller';
import { requireAuth } from '../middleware/requireAuth';
import { uploadGalleryImages } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { galleryIdParamSchema, galleryUploadSchema } from '../schemas/gallery.schema';

/**
 * Gallery write routes, mounted at /api/gallery.
 *
 * Both routes are protected (requireAuth). For the upload, middleware order is:
 * requireAuth → Multer (parse only) → Zod validate → controller (Cloudinary
 * uploads happen ONLY after validation + file-count checks).
 *
 * The PUBLIC read (GET /api/mosques/:id/gallery) lives on the mosque router.
 */
export function createGalleryRouter(env: Env): Router {
  const router = Router();

  router.post(
    '/',
    requireAuth(env),
    uploadGalleryImages,
    validate(galleryUploadSchema),
    createGalleryHandler,
  );

  router.delete('/:id', requireAuth(env), validate(galleryIdParamSchema), deleteGalleryHandler);

  return router;
}
