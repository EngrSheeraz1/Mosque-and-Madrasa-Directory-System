import {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
} from 'mongoose';
import { normalizeText } from '../utils/normalizeText';

/**
 * Mosque collection (§5.2 / §5.4 / §5.6).
 *
 * Notes:
 *  - `cityKey`/`areaKey` are derived, internal normalized keys used for
 *    case-insensitive filtering; they are stripped from API responses.
 *  - `contactNumber` is a STRING (never a number) to preserve `+92`/leading zeros.
 *  - `location` is a GeoJSON Point with coordinates in [longitude, latitude] order.
 *  - Normalization + madrasa rules are enforced by a pre-validate hook so every
 *    write path (service, tests, future scripts) behaves consistently.
 */

// Optional Cloudinary image. `_id: false` + `default: undefined` keeps it truly
// absent (not `{}`) when not provided.
const imageSchema = new Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { _id: false },
);

// All six prayer timings are MANDATORY, non-empty, trimmed free-form strings
// (e.g. "05:12", "After Zuhr"). `trim` converts whitespace-only values to "",
// which then fails `required`.
const prayerTimingField = { type: String, required: true, trim: true } as const;
const prayerTimingsSchema = new Schema(
  {
    fajr: prayerTimingField,
    zuhr: prayerTimingField,
    asr: prayerTimingField,
    maghrib: prayerTimingField,
    isha: prayerTimingField,
    jumuah: prayerTimingField,
  },
  { _id: false },
);

const mosqueSchema = new Schema(
  {
    mosqueName: { type: String, required: true, trim: true },
    imamName: { type: String, required: true, trim: true },
    image: { type: imageSchema, required: false, default: undefined },
    address: { type: String, required: true, trim: true },

    // Display values (original casing preserved).
    city: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    // Derived internal normalized keys (set by the pre-validate hook).
    cityKey: { type: String, required: true },
    areaKey: { type: String, required: true },

    contactNumber: { type: String, required: true, trim: true },
    description: { type: String, trim: true },

    hasMadrasa: { type: Boolean, default: false },
    // Required only when hasMadrasa === true; cleared otherwise (enforced in hook).
    madrasaName: { type: String, trim: true },

    prayerTimings: { type: prayerTimingsSchema, required: true },

    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      // [longitude, latitude] — this ordering is intentional and load-bearing.
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coords: number[]): boolean =>
            Array.isArray(coords) &&
            coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90,
          message: 'coordinates must be [longitude, latitude] within valid ranges',
        },
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: false,
      transform(_doc, ret: Record<string, unknown>) {
        // Never expose internal normalized keys or the version field.
        delete ret.cityKey;
        delete ret.areaKey;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.cityKey;
        delete ret.areaKey;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Indexes.
mosqueSchema.index({ location: '2dsphere' });
mosqueSchema.index({ cityKey: 1 });
mosqueSchema.index({ areaKey: 1 });
mosqueSchema.index({ createdAt: -1 });

export type Mosque = InferSchemaType<typeof mosqueSchema>;
export type MosqueDocument = HydratedDocument<Mosque>;

// Pre-validate: derive normalized keys and enforce the madrasa rules on EVERY
// write path (create, save, future scripts).
mosqueSchema.pre('validate', function (this: MosqueDocument) {
  if (typeof this.city === 'string') {
    this.cityKey = normalizeText(this.city);
  }
  if (typeof this.area === 'string') {
    this.areaKey = normalizeText(this.area);
  }

  if (this.hasMadrasa) {
    if (typeof this.madrasaName !== 'string' || this.madrasaName.trim().length === 0) {
      this.invalidate('madrasaName', 'madrasaName is required when hasMadrasa is true');
    }
  } else {
    // hasMadrasa === false → a stale madrasa name must never persist.
    this.madrasaName = undefined;
  }
});

export const MosqueModel = model('Mosque', mosqueSchema);
