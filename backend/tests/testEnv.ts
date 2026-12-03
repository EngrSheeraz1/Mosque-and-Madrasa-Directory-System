import { parseEnv, type Env } from '../src/config/env';

/**
 * Build a fully-valid parsed `Env` for tests (all required fields, including
 * Cloudinary). Cloudinary values are dummies — the Cloudinary service is mocked
 * in tests, so no real network calls are made.
 */
export function makeTestEnv(overrides: Record<string, string> = {}): Env {
  return parseEnv({
    NODE_ENV: 'test',
    MONGODB_URI: 'mongodb://localhost:27017/mosque_directory',
    CORS_ORIGINS: 'http://localhost:5173,http://localhost:5174',
    JWT_SECRET: 'test_jwt_secret_0123456789_abcdef',
    JWT_EXPIRES_IN: '1d',
    COOKIE_NAME: 'admin_token',
    CLOUDINARY_CLOUD_NAME: 'test-cloud',
    CLOUDINARY_API_KEY: 'test-key',
    CLOUDINARY_API_SECRET: 'test-secret',
    ...overrides,
  });
}
