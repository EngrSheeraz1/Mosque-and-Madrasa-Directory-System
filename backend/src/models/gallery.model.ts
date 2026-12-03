import {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
} from 'mongoose';

/**
 * Gallery collection (Phase 6).
 *
 * One document per gallery image. Gallery images are NOT embedded inside the
 * Mosque document — each image is its own record linked back to a mosque by
 * `mosqueId`. This keeps per-image lifecycle (upload/delete) and ordered reads
 * simple and lets the mosque-delete cascade remove them independently.
 *
 * Notes:
 *  - `image.url` / `image.publicId` are the Cloudinary secure URL + public id.
 *  - `caption` is optional, trimmed, and length-capped.
 *  - `__v` is stripped from every serialized response.
 */

// Cloudinary image is mandatory for a gallery record (unlike the mosque main
// image, which is optional). `_id: false` keeps the subdocument lean.
const galleryImageSchema = new Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { _id: false },
);

// Reasonable upper bound for a short image caption.
export const MAX_CAPTION_LENGTH = 300;

const gallerySchema = new Schema(
  {
    mosqueId: {
      type: Schema.Types.ObjectId,
      ref: 'Mosque',
      required: true,
      index: true,
    },
    image: { type: galleryImageSchema, required: true },
    caption: {
      type: String,
      trim: true,
      maxlength: [MAX_CAPTION_LENGTH, `caption must be at most ${MAX_CAPTION_LENGTH} characters`],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: false,
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Indexes: single index on mosqueId (all reads filter by it) plus a compound
// index that also orders by createdAt for the deterministic ascending read.
gallerySchema.index({ mosqueId: 1, createdAt: 1 });

export type Gallery = InferSchemaType<typeof gallerySchema>;
export type GalleryDocument = HydratedDocument<Gallery>;

export const GalleryModel = model('Gallery', gallerySchema);
