import mongoose from 'mongoose';
import { z } from 'zod';
import { MAX_CAPTION_LENGTH } from '../models/gallery.model';

/**
 * Validation for the gallery APIs (Phase 6).
 *
 * Caption contract (index-aligned array):
 *  - `captions` arrives as a JSON-stringified array; `captions[i]` maps to
 *    `images[i]`.
 *  - Each entry may be a string, `null`, or omitted by a shorter array.
 *  - Strings are trimmed; an empty (or whitespace-only) string becomes "no
 *    caption" (normalized to `null`).
 *  - Invalid JSON → 400; non-array JSON → 400; a non-string/non-null entry → 400;
 *    an over-length caption → 400.
 *  - "captions longer than the number of uploaded images" is enforced at the
 *    controller (it needs the parsed file count, which Zod does not see).
 */

const objectId = (message: string) =>
  z.string().refine((value) => mongoose.isValidObjectId(value), message);

// A single caption entry: string (trimmed, length-capped) or null. Whitespace-
// only / empty strings normalize to null (== "no caption").
const captionEntrySchema = z
  .preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z.union([
      z.string().max(MAX_CAPTION_LENGTH, `caption must be at most ${MAX_CAPTION_LENGTH} characters`),
      z.null(),
    ]),
  )
  .transform((value) => (value === '' ? null : value));

// captions: optional JSON string → array of caption entries. Invalid JSON and
// non-array JSON both surface as 400 (never 500).
const captionsField = z
  .string()
  .transform((value, ctx) => {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'captions must be valid JSON' });
      return z.NEVER;
    }
  })
  .pipe(z.array(captionEntrySchema, { invalid_type_error: 'captions must be a JSON array' }));

export const galleryUploadSchema = z.object({
  body: z.object({
    mosqueId: z
      .string({ required_error: 'mosqueId is required' })
      .refine((value) => mongoose.isValidObjectId(value), 'Invalid mosque id'),
    captions: captionsField.optional(),
  }),
});

export type GalleryUploadBody = z.infer<typeof galleryUploadSchema>['body'];

/** Path-param schema for DELETE /api/gallery/:id — malformed id → 400. */
export const galleryIdParamSchema = z.object({
  params: z.object({
    id: objectId('Invalid gallery id'),
  }),
});

export type GalleryIdParam = z.infer<typeof galleryIdParamSchema>['params'];
