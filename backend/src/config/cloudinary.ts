import { v2 as cloudinary } from 'cloudinary';
import type { Env } from './env';

/**
 * Configure the Cloudinary v2 singleton from validated env. Called once at
 * server startup. Secrets live only in the backend env — never in responses.
 */
export function configureCloudinary(env: Env): void {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export { cloudinary };
