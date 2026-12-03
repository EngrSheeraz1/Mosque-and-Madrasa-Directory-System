import dotenv from 'dotenv';
import { z } from 'zod';

/**
 * Environment configuration — loaded and validated with Zod.
 *
 * Design goals:
 *  - validate values and fail clearly on invalid required input
 *  - coerce PORT to a number and CORS_ORIGINS to an array
 *  - be testable without starting the server (`parseEnv` takes a plain source)
 *  - never log or expose secret values
 *
 * Admin-seed credentials (ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD) are NOT
 * part of the server runtime config — the server must boot without them. They
 * are validated separately by `parseAdminSeedEnv`, used only by the seed script.
 */

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  PORT: z.coerce
    .number({ invalid_type_error: 'PORT must be a number' })
    .int('PORT must be an integer')
    .min(1, 'PORT must be between 1 and 65535')
    .max(65535, 'PORT must be between 1 and 65535')
    .default(5000),

  // Required. Local Docker/Community MongoDB in development; validated to a real
  // connection-string shape so misconfiguration fails loudly instead of
  // silently pointing at the wrong database.
  MONGODB_URI: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z
      .string({ required_error: 'MONGODB_URI is required' })
      .min(1, 'MONGODB_URI is required')
      .regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URI must be a valid mongodb:// connection string'),
  ),

  // Comma-separated list of allowed frontend origins. Optional here so that the
  // localhost default can be applied ONLY outside production (see parseEnv);
  // production must set it explicitly and fails clearly if it does not.
  CORS_ORIGINS: z.string().trim().min(1, 'CORS_ORIGINS must not be empty').optional(),

  // Auth (Phase 2). JWT_SECRET is required and must not be trivially short —
  // there is deliberately no default (a shared default secret is a vulnerability).
  JWT_SECRET: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z
      .string({ required_error: 'JWT_SECRET is required' })
      .min(16, 'JWT_SECRET must be at least 16 characters'),
  ),
  JWT_EXPIRES_IN: z.string().trim().min(1, 'JWT_EXPIRES_IN must not be empty').default('1d'),
  COOKIE_NAME: z.string().trim().min(1, 'COOKIE_NAME must not be empty').default('admin_token'),

  // Cloudinary (Phase 5). Required. Never exposed in API responses.
  CLOUDINARY_CLOUD_NAME: z.string().trim().min(1, 'CLOUDINARY_CLOUD_NAME is required'),
  CLOUDINARY_API_KEY: z.string().trim().min(1, 'CLOUDINARY_API_KEY is required'),
  CLOUDINARY_API_SECRET: z.string().trim().min(1, 'CLOUDINARY_API_SECRET is required'),
});

export interface Env {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  MONGODB_URI: string;
  CORS_ORIGINS: string[];
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  COOKIE_NAME: string;
  CLOUDINARY_CLOUD_NAME: string;
  CLOUDINARY_API_KEY: string;
  CLOUDINARY_API_SECRET: string;
  isDevelopment: boolean;
  isProduction: boolean;
  isTest: boolean;
}

type EnvSource = Record<string, string | undefined>;

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `  • ${issue.path.length ? issue.path.join('.') : '(root)'}: ${issue.message}`)
    .join('\n');
}

/**
 * Validate an environment source object and return a typed, parsed config.
 * Throws a clear, aggregated error on invalid input. Never includes secret
 * values in the error message — only field names and reasons.
 */
export function parseEnv(source: EnvSource = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${formatIssues(result.error)}`);
  }

  const {
    NODE_ENV,
    PORT,
    MONGODB_URI,
    CORS_ORIGINS,
    JWT_SECRET,
    JWT_EXPIRES_IN,
    COOKIE_NAME,
    CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET,
  } = result.data;

  // Development/test may fall back to the standard localhost frontends, but
  // production origins must be environment-driven: a missing CORS_ORIGINS in
  // production fails clearly rather than silently booting with localhost.
  const isProduction = NODE_ENV === 'production';
  const corsSource =
    CORS_ORIGINS && CORS_ORIGINS.length > 0
      ? CORS_ORIGINS
      : isProduction
        ? null
        : 'http://localhost:5173,http://localhost:5174';

  if (corsSource === null) {
    throw new Error(
      'Invalid environment configuration:\n' +
        '  • CORS_ORIGINS: is required in production (set the exact user + admin frontend origins; ' +
        'the localhost default is only applied in development/test)',
    );
  }

  const corsOrigins = corsSource
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return {
    NODE_ENV,
    PORT,
    MONGODB_URI,
    CORS_ORIGINS: corsOrigins,
    JWT_SECRET,
    JWT_EXPIRES_IN,
    COOKIE_NAME,
    CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET,
    isDevelopment: NODE_ENV === 'development',
    isProduction: NODE_ENV === 'production',
    isTest: NODE_ENV === 'test',
  };
}

/**
 * Admin-seed credentials — validated independently of the server runtime config.
 * All three are required; the email is normalized (trimmed + lowercased).
 */
const adminSeedSchema = z.object({
  ADMIN_NAME: z.string().trim().min(1, 'ADMIN_NAME is required'),
  ADMIN_EMAIL: z
    .string({ required_error: 'ADMIN_EMAIL is required' })
    .trim()
    .toLowerCase()
    .email('ADMIN_EMAIL must be a valid email address'),
  ADMIN_PASSWORD: z
    .string({ required_error: 'ADMIN_PASSWORD is required' })
    .min(8, 'ADMIN_PASSWORD must be at least 8 characters'),
});

export interface AdminSeedCredentials {
  name: string;
  email: string;
  password: string;
}

export function parseAdminSeedEnv(source: EnvSource = process.env): AdminSeedCredentials {
  const result = adminSeedSchema.safeParse(source);

  if (!result.success) {
    throw new Error(`Invalid admin seed configuration:\n${formatIssues(result.error)}`);
  }

  return {
    name: result.data.ADMIN_NAME,
    email: result.data.ADMIN_EMAIL,
    password: result.data.ADMIN_PASSWORD,
  };
}

let cached: Env | null = null;

/**
 * Load `.env` (dev convenience) then validate `process.env`. Cached after the
 * first call. Used by the server entrypoint; tests call `parseEnv` directly to
 * stay free of any `.env`/`process.env` side effects.
 */
export function loadEnv(): Env {
  if (cached === null) {
    dotenv.config();
    cached = parseEnv(process.env);
  }
  return cached;
}
