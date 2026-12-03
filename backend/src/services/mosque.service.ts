import type { FilterQuery } from 'mongoose';
import { MosqueModel, type Mosque, type MosqueDocument } from '../models/mosque.model';
import { normalizeText } from '../utils/normalizeText';
import { escapeRegex } from '../utils/escapeRegex';
import { paginationSkip } from '../utils/pagination';
import type { ListQuery, MosqueBody, NearbyQuery } from '../schemas/mosque.schema';
import { GalleryModel } from '../models/gallery.model';
import { destroyImage, uploadImageBuffer } from './cloudinary.service';

/**
 * Business logic for public mosque reads. Services call Mongoose directly
 * (no repository layer). Both the list and search endpoints reuse `listMosques`.
 *
 * Sorting: the DEFAULT sort is `createdAt` descending (newest first); `sort=latest`
 * is an explicit alias for that same ordering.
 */
export interface ListMosquesResult {
  items: MosqueDocument[];
  total: number;
}

export async function listMosques(params: ListQuery): Promise<ListMosquesResult> {
  const { page, limit, q, city, area } = params;

  const filter: FilterQuery<Mosque> = {};

  // City/area filters match the normalized keys → case- and whitespace-insensitive.
  if (city) filter.cityKey = normalizeText(city);
  if (area) filter.areaKey = normalizeText(area);

  // Free-text search: escaped, case-insensitive regex over display fields.
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ mosqueName: pattern }, { city: pattern }, { area: pattern }];
  }

  // Default sort === latest === createdAt descending.
  const sortSpec: Record<string, 1 | -1> = { createdAt: -1 };

  const [items, total] = await Promise.all([
    MosqueModel.find(filter).sort(sortSpec).skip(paginationSkip(page, limit)).limit(limit),
    MosqueModel.countDocuments(filter),
  ]);

  return { items, total };
}

export async function getMosqueById(id: string): Promise<MosqueDocument | null> {
  return MosqueModel.findById(id);
}

// ─────────────────────────────────────────────────────────────
// Admin write operations + failure-safe main-image lifecycle (§8.1)
// ─────────────────────────────────────────────────────────────

/** Map a validated body to model fields, assembling location as [lng, lat]. */
function toModelFields(input: MosqueBody) {
  return {
    mosqueName: input.mosqueName,
    imamName: input.imamName,
    address: input.address,
    city: input.city,
    area: input.area,
    contactNumber: input.contactNumber, // stays a string
    description: input.description,
    hasMadrasa: input.hasMadrasa,
    madrasaName: input.madrasaName, // cleared by the model hook when hasMadrasa=false
    prayerTimings: input.prayerTimings,
    location: {
      type: 'Point' as const,
      coordinates: [input.longitude, input.latitude], // [longitude, latitude]
    },
  };
}

/**
 * Create: validate → (optional) upload → save. If the DB save fails AFTER an
 * upload, destroy the just-uploaded image so Cloudinary is not left an orphan.
 */
export async function createMosque(
  input: MosqueBody,
  imageBuffer?: Buffer,
): Promise<MosqueDocument> {
  const uploaded = imageBuffer ? await uploadImageBuffer(imageBuffer) : undefined;

  try {
    const doc = new MosqueModel({ ...toModelFields(input), image: uploaded });
    await doc.save();
    return doc;
  } catch (error) {
    if (uploaded) {
      await destroyImage(uploaded.publicId).catch((cleanupError) => {
        // eslint-disable-next-line no-console
        console.error(
          `[cloudinary] rollback failed for orphan ${uploaded.publicId}:`,
          cleanupError,
        );
      });
    }
    throw error;
  }
}

/**
 * Update (load-doc-then-.save() so model hooks run):
 *  1. load existing (404 if absent)
 *  2. if a replacement image is provided, upload the NEW image first
 *  3. assign fields (full replacement) + new image, then save
 *  4. only AFTER a successful save, destroy the OLD image
 *  5. if the save fails, destroy the NEW image and keep the OLD one intact
 * A request without an image retains the current image.
 */
export async function updateMosque(
  id: string,
  input: MosqueBody,
  imageBuffer?: Buffer,
): Promise<MosqueDocument | null> {
  const existing = await MosqueModel.findById(id);
  if (!existing) return null;

  // Capture the old publicId as a plain string (spreading a Mongoose subdocument
  // would NOT copy its schema fields).
  const oldImagePublicId = existing.image?.publicId;
  const newUploaded = imageBuffer ? await uploadImageBuffer(imageBuffer) : undefined;

  existing.set(toModelFields(input));
  if (newUploaded) {
    existing.set('image', newUploaded);
  }

  try {
    await existing.save();
  } catch (error) {
    if (newUploaded) {
      await destroyImage(newUploaded.publicId).catch((cleanupError) => {
        // eslint-disable-next-line no-console
        console.error(
          `[cloudinary] rollback failed for new image ${newUploaded.publicId}:`,
          cleanupError,
        );
      });
    }
    throw error; // old image + old DB row remain intact
  }

  // DB save succeeded → now it is safe to destroy the replaced old image.
  if (newUploaded && oldImagePublicId) {
    await destroyImage(oldImagePublicId).catch((cleanupError) => {
      // eslint-disable-next-line no-console
      console.error(
        `[cloudinary] failed to delete replaced image ${oldImagePublicId} (orphan):`,
        cleanupError,
      );
    });
  }

  return existing;
}

/**
 * Delete a mosque + cascade its gallery (Phase 6).
 *
 * Order:
 *  1. load the mosque (404 → null if absent)
 *  2. BEFORE deleting anything, collect the main-image publicId AND every
 *     gallery image's publicId
 *  3. delete the mosque document, then delete all Gallery documents for it
 *  4. best-effort destroy every Cloudinary asset (main + gallery); a failed
 *     remote delete leaves a logged orphan and NEVER restores a DB record
 *
 * Non-transactional note: the local MongoDB is standalone (no replica set), so
 * the two DB deletions are NOT wrapped in a transaction. If the process died
 * between them, a few orphaned gallery rows could remain; that is an accepted,
 * documented limitation of the standalone setup — we do not force a replica set
 * solely to make this atomic.
 */
export async function deleteMosque(id: string): Promise<MosqueDocument | null> {
  const existing = await MosqueModel.findById(id);
  if (!existing) return null;

  // Capture every publicId BEFORE removing any DB records.
  const mainImagePublicId = existing.image?.publicId;
  const galleryDocs = await GalleryModel.find({ mosqueId: existing._id });
  const galleryPublicIds = galleryDocs
    .map((doc) => doc.image?.publicId)
    .filter((publicId): publicId is string => typeof publicId === 'string' && publicId.length > 0);

  // DB deletions first (mosque, then its gallery rows).
  await existing.deleteOne();
  await GalleryModel.deleteMany({ mosqueId: existing._id });

  // Best-effort Cloudinary cleanup for the main image + all gallery images.
  const publicIdsToDestroy = [
    ...(mainImagePublicId ? [mainImagePublicId] : []),
    ...galleryPublicIds,
  ];

  await Promise.all(
    publicIdsToDestroy.map((publicId) =>
      destroyImage(publicId).catch((cleanupError) => {
        // eslint-disable-next-line no-console
        console.error(`[cloudinary] orphaned image after mosque delete: ${publicId}`, cleanupError);
      }),
    ),
  );

  return existing;
}

/**
 * Nearby search via MongoDB `$geoNear` (uses the `location` 2dsphere index).
 *
 * Distance rule: `distanceMeters` is the spherical geodesic distance from
 * `$geoNear`; `distanceKm = distanceMeters / 1000`. Both are rounded to 2
 * decimal places. `$geoNear` sorts nearest-first and honours `maxDistance`; a
 * trailing `$limit` caps the count.
 *
 * Aggregation returns plain objects (the model's toJSON transform does NOT run),
 * so internal fields (`cityKey`, `areaKey`, `__v`) are stripped here explicitly.
 */
export interface NearbyMosque {
  [key: string]: unknown;
  distanceMeters: number;
  distanceKm: number;
}

interface RawNearbyDoc {
  cityKey?: unknown;
  areaKey?: unknown;
  __v?: unknown;
  distanceMeters?: number;
  [key: string]: unknown;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function findNearbyMosques(params: NearbyQuery): Promise<NearbyMosque[]> {
  const { lng, lat, maxDistance, limit } = params;

  const docs = await MosqueModel.aggregate<RawNearbyDoc>([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] }, // [longitude, latitude]
        distanceField: 'distanceMeters',
        spherical: true,
        maxDistance,
      },
    },
    { $limit: limit },
  ]);

  return docs.map(({ cityKey, areaKey, __v, distanceMeters, ...rest }) => {
    void cityKey;
    void areaKey;
    void __v;
    const meters = typeof distanceMeters === 'number' ? distanceMeters : 0;
    return {
      ...rest,
      distanceMeters: round2(meters),
      distanceKm: round2(meters / 1000),
    };
  });
}
