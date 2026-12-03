import { GalleryModel, type GalleryDocument } from '../models/gallery.model';
import { MosqueModel } from '../models/mosque.model';
import { AppError } from '../utils/AppError';
import {
  destroyImage,
  uploadGalleryImage,
  type UploadedImage,
} from './cloudinary.service';

/**
 * Gallery business logic (Phase 6).
 *
 * The batch upload is failure-safe and behaves as all-or-nothing to the API
 * consumer: every Cloudinary asset uploaded during a request is tracked, and if
 * ANY step fails, all of that request's uploads are destroyed and any partially
 * inserted Gallery documents are removed. Assets/records that existed BEFORE the
 * request are never touched.
 *
 * Non-transactional note: the local MongoDB is a standalone (no replica set), so
 * multi-document transactions are unavailable. We therefore compensate manually
 * (delete-inserted + destroy-uploaded) instead of relying on a transaction, and
 * we do NOT introduce a replica-set requirement solely for this.
 */

// Normalize a validated caption entry (string | null | undefined) to the value
// actually stored: a non-empty string, or `undefined` (== absent) otherwise.
function normalizeCaption(entry: string | null | undefined): string | undefined {
  return typeof entry === 'string' && entry.length > 0 ? entry : undefined;
}

/** Best-effort Cloudinary cleanup for a set of publicIds — never throws. */
async function destroyAll(publicIds: string[], context: string): Promise<void> {
  await Promise.all(
    publicIds.map((publicId) =>
      destroyImage(publicId).catch((cleanupError) => {
        // eslint-disable-next-line no-console
        console.error(`[cloudinary] ${context}: failed to destroy ${publicId} (orphan):`, cleanupError);
      }),
    ),
  );
}

/**
 * Public read: gallery for a mosque, deterministic order (createdAt asc, then
 * _id asc so upload order is stable). Throws 404 when the mosque does not exist.
 */
export async function getGalleryForMosque(mosqueId: string): Promise<GalleryDocument[]> {
  const mosque = await MosqueModel.findById(mosqueId);
  if (!mosque) {
    throw new AppError('Mosque not found', 404);
  }

  return GalleryModel.find({ mosqueId }).sort({ createdAt: 1, _id: 1 });
}

/**
 * Create N gallery documents from N uploaded image buffers.
 *
 * Flow (failure-safe):
 *  1. verify the mosque exists (404 BEFORE any Cloudinary upload)
 *  2. upload every buffer; if any upload fails, destroy all that succeeded → throw
 *  3. only after ALL uploads succeed, persist one Gallery doc per image
 *  4. if persistence fails, remove any inserted docs AND destroy every uploaded
 *     image from this request → throw
 *
 * `captions[i]` aligns with `buffers[i]`; the returned docs preserve input order.
 */
export async function createGalleryImages(
  mosqueId: string,
  buffers: Buffer[],
  captions: (string | null)[],
): Promise<GalleryDocument[]> {
  const mosque = await MosqueModel.findById(mosqueId);
  if (!mosque) {
    throw new AppError('Mosque not found', 404);
  }

  // ── 1. Upload all images (concurrently), tracking every success ──────────
  const settled = await Promise.allSettled(buffers.map((buffer) => uploadGalleryImage(buffer)));

  const uploaded: UploadedImage[] = [];
  for (const result of settled) {
    if (result.status === 'fulfilled') uploaded.push(result.value);
  }

  const firstFailure = settled.find((r) => r.status === 'rejected') as
    | PromiseRejectedResult
    | undefined;

  if (firstFailure) {
    // Roll back every image that DID upload during this request.
    await destroyAll(
      uploaded.map((u) => u.publicId),
      'upload rollback',
    );
    throw firstFailure.reason instanceof Error
      ? firstFailure.reason
      : new Error('Gallery image upload failed');
  }

  // ── 2. Persist one Gallery document per uploaded image, in order ─────────
  const created: GalleryDocument[] = [];
  try {
    for (let i = 0; i < uploaded.length; i += 1) {
      const doc = new GalleryModel({
        mosqueId,
        image: uploaded[i],
        caption: normalizeCaption(captions[i]),
      });
      // eslint-disable-next-line no-await-in-loop
      await doc.save();
      created.push(doc);
    }
  } catch (dbError) {
    // Compensate: remove any docs already inserted in THIS request, then destroy
    // every image uploaded in THIS request. Pre-existing records are untouched.
    await Promise.all(
      created.map((doc) =>
        doc.deleteOne().catch((cleanupError) => {
          // eslint-disable-next-line no-console
          console.error(`[gallery] failed to remove partially inserted doc ${doc.id}:`, cleanupError);
        }),
      ),
    );
    await destroyAll(
      uploaded.map((u) => u.publicId),
      'db-failure rollback',
    );
    throw dbError;
  }

  return created;
}

/**
 * Delete a single gallery image: capture publicId → delete the DB doc → best-
 * effort destroy the Cloudinary asset. A failed remote delete leaves a logged
 * orphan; the DB document is never restored. Returns null when the id is absent.
 */
export async function deleteGalleryImage(id: string): Promise<GalleryDocument | null> {
  const existing = await GalleryModel.findById(id);
  if (!existing) return null;

  const publicId = existing.image?.publicId;

  await existing.deleteOne();

  if (publicId) {
    await destroyImage(publicId).catch((cleanupError) => {
      // eslint-disable-next-line no-console
      console.error(`[cloudinary] orphaned gallery image after delete: ${publicId}`, cleanupError);
    });
  }

  return existing;
}
