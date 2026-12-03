import mongoose from 'mongoose';
import { z } from 'zod';

/** Nearby search tunables (documented; reused by schema + tests). */
export const DEFAULT_NEARBY_LIMIT = 20;
export const DEFAULT_NEARBY_DISTANCE_METERS = 10_000; // 10 km
export const MAX_NEARBY_DISTANCE_METERS = 50_000; // 50 km — practical "nearby" ceiling

/**
 * Query schema shared by GET /api/mosques and GET /api/mosques/search.
 *
 *  - `page`  : coerced int, default 1, minimum 1 (below-min/non-numeric → 400)
 *  - `limit` : coerced int, default 12, minimum 1, maximum 50 (out-of-range,
 *              non-numeric, or below-min values are rejected with 400 — never clamped)
 *  - `q`/`city`/`area` : optional trimmed text (empty is ignored downstream);
 *              capped at 100 chars as an abuse/ReDoS guard
 *  - `sort`  : optional; only `latest` is accepted (anything else → 400)
 */
export const listQuerySchema = z.object({
  query: z.object({
    page: z.coerce
      .number({ invalid_type_error: 'page must be a number' })
      .int('page must be an integer')
      .min(1, 'page must be >= 1')
      .default(1),
    limit: z.coerce
      .number({ invalid_type_error: 'limit must be a number' })
      .int('limit must be an integer')
      .min(1, 'limit must be >= 1')
      .max(50, 'limit must be <= 50')
      .default(12),
    q: z.string().trim().max(100, 'q is too long').optional(),
    city: z.string().trim().max(100, 'city is too long').optional(),
    area: z.string().trim().max(100, 'area is too long').optional(),
    sort: z.enum(['latest'], { message: "sort must be 'latest'" }).optional(),
  }),
});

export type ListQuery = z.infer<typeof listQuerySchema>['query'];

/**
 * Query schema for GET /api/mosques/nearby.
 *
 *  - `lng` : required finite number in [-180, 180]
 *  - `lat` : required finite number in [-90, 90]
 *  - `maxDistance` : metres, default 10000, must be > 0 and <= 50000 (never clamped)
 *  - `limit` : int, default 20, min 1, max 50 (out-of-range → 400, never clamped)
 *
 * Missing/non-numeric coordinates fail `.finite()` (NaN) and return 400.
 */
export const nearbyQuerySchema = z.object({
  query: z.object({
    lng: z.coerce
      .number({ invalid_type_error: 'lng must be a number' })
      .finite('lng must be a finite number')
      .min(-180, 'lng must be >= -180')
      .max(180, 'lng must be <= 180'),
    lat: z.coerce
      .number({ invalid_type_error: 'lat must be a number' })
      .finite('lat must be a finite number')
      .min(-90, 'lat must be >= -90')
      .max(90, 'lat must be <= 90'),
    maxDistance: z.coerce
      .number({ invalid_type_error: 'maxDistance must be a number' })
      .finite('maxDistance must be a finite number')
      .gt(0, 'maxDistance must be greater than 0')
      .max(MAX_NEARBY_DISTANCE_METERS, `maxDistance must be <= ${MAX_NEARBY_DISTANCE_METERS}`)
      .default(DEFAULT_NEARBY_DISTANCE_METERS),
    limit: z.coerce
      .number({ invalid_type_error: 'limit must be a number' })
      .int('limit must be an integer')
      .min(1, 'limit must be >= 1')
      .max(50, 'limit must be <= 50')
      .default(DEFAULT_NEARBY_LIMIT),
  }),
});

export type NearbyQuery = z.infer<typeof nearbyQuerySchema>['query'];

/** Path-param schema for GET /api/mosques/:id — rejects malformed ObjectIds with 400. */
export const mosqueIdParamSchema = z.object({
  params: z.object({
    id: z.string().refine((value) => mongoose.isValidObjectId(value), 'Invalid mosque id'),
  }),
});

export type MosqueIdParam = z.infer<typeof mosqueIdParamSchema>['params'];

// ─────────────────────────────────────────────────────────────
// Admin create/update multipart body (Phase 5)
// ─────────────────────────────────────────────────────────────
const requiredTiming = (name: string) => z.string().trim().min(1, `${name} is required`);

const prayerTimingsObjectSchema = z.object({
  fajr: requiredTiming('fajr'),
  zuhr: requiredTiming('zuhr'),
  asr: requiredTiming('asr'),
  maghrib: requiredTiming('maghrib'),
  isha: requiredTiming('isha'),
  jumuah: requiredTiming('jumuah'),
});

// hasMadrasa is transmitted as the string "true"/"false" over multipart.
// Parse STRICTLY — anything else fails the boolean check (never coerced to false).
const hasMadrasaField = z.preprocess((value) => {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return value;
}, z.boolean({ invalid_type_error: 'hasMadrasa must be exactly "true" or "false"' }));

// prayerTimings arrives as a JSON string. Parse safely: invalid JSON → 400 (not
// 500), then validate the six mandatory, non-empty fields.
const prayerTimingsField = z
  .string({ required_error: 'prayerTimings is required' })
  .transform((value, ctx) => {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'prayerTimings must be valid JSON' });
      return z.NEVER;
    }
  })
  .pipe(prayerTimingsObjectSchema);

const latitudeField = z.coerce
  .number({ invalid_type_error: 'latitude must be a number' })
  .finite('latitude must be a finite number')
  .min(-90, 'latitude must be >= -90')
  .max(90, 'latitude must be <= 90');

const longitudeField = z.coerce
  .number({ invalid_type_error: 'longitude must be a number' })
  .finite('longitude must be a finite number')
  .min(-180, 'longitude must be >= -180')
  .max(180, 'longitude must be <= 180');

export const mosqueBodySchema = z
  .object({
    mosqueName: z.string().trim().min(1, 'mosqueName is required'),
    imamName: z.string().trim().min(1, 'imamName is required'),
    address: z.string().trim().min(1, 'address is required'),
    city: z.string().trim().min(1, 'city is required'),
    area: z.string().trim().min(1, 'area is required'),
    contactNumber: z.string().trim().min(1, 'contactNumber is required'),
    description: z.string().trim().optional(),
    hasMadrasa: hasMadrasaField,
    madrasaName: z.string().trim().optional(),
    latitude: latitudeField,
    longitude: longitudeField,
    prayerTimings: prayerTimingsField,
  })
  .superRefine((data, ctx) => {
    if (data.hasMadrasa && (data.madrasaName === undefined || data.madrasaName.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['madrasaName'],
        message: 'madrasaName is required when hasMadrasa is true',
      });
    }
  });

export type MosqueBody = z.infer<typeof mosqueBodySchema>;

export const createMosqueSchema = z.object({ body: mosqueBodySchema });

export const updateMosqueSchema = z.object({
  body: mosqueBodySchema,
  params: z.object({
    id: z.string().refine((value) => mongoose.isValidObjectId(value), 'Invalid mosque id'),
  }),
});
