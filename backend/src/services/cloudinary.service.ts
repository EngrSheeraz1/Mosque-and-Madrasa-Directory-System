import { cloudinary } from '../config/cloudinary';

/**
 * Typed Cloudinary helpers for mosque main images. Mocked in the test suite —
 * no real network calls happen during automated tests.
 */

export interface UploadedImage {
  url: string;
  publicId: string;
}

export const MOSQUE_IMAGE_FOLDER = 'mosque-directory/mosques';
export const GALLERY_IMAGE_FOLDER = 'mosque-directory/gallery';

/** Upload an in-memory image buffer; resolves with the stored url + publicId. */
export function uploadImageBuffer(
  buffer: Buffer,
  folder: string = MOSQUE_IMAGE_FOLDER,
): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload failed'));
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });
}

/**
 * Upload a single gallery image buffer to the gallery folder. Thin wrapper over
 * `uploadImageBuffer` — the low-level stream logic is shared, not duplicated.
 */
export function uploadGalleryImage(buffer: Buffer): Promise<UploadedImage> {
  return uploadImageBuffer(buffer, GALLERY_IMAGE_FOLDER);
}

/** Delete an image by its Cloudinary publicId. */
export async function destroyImage(publicId: string): Promise<void> {
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
}
