import { z } from 'zod'

/**
 * Gallery upload validation (frozen Backend Phase 6).
 *
 * These constants are duplicated (not imported from the mosques feature) on
 * purpose — a feature must not deep-import another feature's internals. They
 * mirror the backend Multer/Zod limits: 1–10 files, ≤5 MB each, JPEG/PNG/WebP,
 * captions ≤ 300 chars.
 */
export const MAX_GALLERY_FILES = 10
export const MAX_IMAGE_MB = 5
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const
export const MAX_CAPTION_LENGTH = 300

/** A single caption: any string up to the max length (empty is allowed). */
export const captionSchema = z
  .string()
  .max(
    MAX_CAPTION_LENGTH,
    `Caption must be at most ${MAX_CAPTION_LENGTH} characters`,
  )

/** A single gallery file: accepted type and within the size limit. */
export const galleryFileSchema = z
  .custom<File>((f) => f instanceof File, 'Please choose a valid image file')
  .refine(
    (f) => (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(f.type),
    'must be a JPEG, PNG, or WebP file',
  )
  .refine(
    (f) => f.size <= MAX_IMAGE_BYTES,
    `must be ${MAX_IMAGE_MB} MB or smaller`,
  )

/** Validate one caption; returns the first message or undefined when valid. */
export function captionError(caption: string): string | undefined {
  const result = captionSchema.safeParse(caption)
  return result.success ? undefined : result.error.issues[0]?.message
}

/** Validate one file; returns the first message or undefined when valid. */
export function galleryFileError(file: File): string | undefined {
  const result = galleryFileSchema.safeParse(file)
  return result.success ? undefined : result.error.issues[0]?.message
}
