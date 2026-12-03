import type { RequestHandler } from 'express';
import {
  createGalleryImages,
  deleteGalleryImage,
  getGalleryForMosque,
} from '../services/gallery.service';
import type { GalleryIdParam, GalleryUploadBody } from '../schemas/gallery.schema';
import type { MosqueIdParam } from '../schemas/mosque.schema';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { MAX_GALLERY_FILES } from '../middleware/upload';

/**
 * GET /api/mosques/:id/gallery (public) — gallery images for a mosque in a
 * deterministic order. 400 on a malformed mosque id (schema); 404 when the
 * mosque does not exist (service); `{ data: [] }` when it exists but is empty.
 */
export const getMosqueGalleryHandler: RequestHandler = asyncHandler(async (req, res) => {
  const { id } = req.params as unknown as MosqueIdParam;

  const items = await getGalleryForMosque(id);

  res.status(200).json({ data: items.map((doc) => doc.toJSON()) });
});

/**
 * POST /api/gallery (protected) — upload 1..MAX_GALLERY_FILES gallery images.
 * `req.body` is validated (mosqueId + optional captions); `req.files` are the
 * parsed image buffers. Cloudinary uploads happen in the service, only after
 * validation and the file-count / caption-alignment checks pass. Returns 201.
 */
export const createGalleryHandler: RequestHandler = asyncHandler(async (req, res) => {
  const { mosqueId, captions } = req.body as unknown as GalleryUploadBody;

  const files = Array.isArray(req.files) ? req.files : [];

  // "At least one image" — Multer permits zero files, so enforce it here.
  if (files.length === 0) {
    throw new AppError('At least one image is required', 400);
  }

  // Alignment guard: captions may be shorter than (or equal to) the image
  // count, but never longer. (captions[i] maps to images[i].)
  if (captions && captions.length > files.length) {
    throw new AppError(
      `captions cannot have more entries than uploaded images (max ${MAX_GALLERY_FILES})`,
      400,
    );
  }

  const buffers = files.map((file) => file.buffer);
  const created = await createGalleryImages(mosqueId, buffers, captions ?? []);

  res.status(201).json({ data: created.map((doc) => doc.toJSON()) });
});

/** DELETE /api/gallery/:id (protected) — delete doc + best-effort image cleanup. */
export const deleteGalleryHandler: RequestHandler = asyncHandler(async (req, res) => {
  const { id } = req.params as unknown as GalleryIdParam;

  const deleted = await deleteGalleryImage(id);
  if (!deleted) {
    throw new AppError('Gallery image not found', 404);
  }

  res.status(200).json({ data: { success: true } });
});
