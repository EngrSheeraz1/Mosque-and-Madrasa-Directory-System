import multer from 'multer';
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

/**
 * Multer upload middleware for mosque images.
 *
 * Two configurations share the SAME restrictions:
 *  - `uploadMosqueImage`  — the mosque MAIN image (field `image`, at most one)
 *  - `uploadGalleryImages` — gallery images (field `images`, 1..10 files)
 *
 * Shared restrictions:
 *  - memoryStorage (buffer only — Cloudinary upload happens later, in the
 *    service, and ONLY after Zod field validation succeeds)
 *  - max size 5 MB per file
 *  - accept JPEG / PNG / WebP only (both MIME type AND file extension) — this
 *    deliberately rejects other `image/*` values such as SVG
 *
 * Invalid uploads surface as 400 via the central error handler (a rejecting
 * fileFilter → AppError; Multer limit errors, e.g. too large / too many files /
 * unexpected field → MulterError, mapped to 400).
 */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_GALLERY_FILES = 10;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSION = /\.(jpe?g|png|webp)$/i;

// Shared JPEG/PNG/WebP filter (MIME + extension). Reused by both uploads so the
// main-image restrictions and the gallery restrictions never drift apart.
const imageFileFilter: NonNullable<multer.Options['fileFilter']> = (_req, file, cb) => {
  const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype);
  const extOk = ALLOWED_EXTENSION.test(file.originalname);
  if (mimeOk && extOk) {
    cb(null, true);
    return;
  }
  cb(new AppError('Only JPEG, PNG, or WebP images are allowed', 400));
};

// Mosque main image — exactly one file under field `image`.
export const uploadMosqueImage: RequestHandler = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: imageFileFilter,
}).single('image');

// Gallery images — up to MAX_GALLERY_FILES files under field `images`. The
// "at least one image" rule is enforced at the controller level (Multer allows
// zero files); Multer here caps the maximum and enforces size/type.
export const uploadGalleryImages: RequestHandler = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: MAX_GALLERY_FILES },
  fileFilter: imageFileFilter,
}).array('images', MAX_GALLERY_FILES);
