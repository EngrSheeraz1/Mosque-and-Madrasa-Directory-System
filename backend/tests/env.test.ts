import { describe, expect, it } from 'vitest';
import { parseEnv, parseAdminSeedEnv } from '../src/config/env';

const cloudinary = {
  CLOUDINARY_CLOUD_NAME: 'test-cloud',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: 'test-secret',
};

const validSource = {
  NODE_ENV: 'test',
  PORT: '5000',
  MONGODB_URI: 'mongodb://localhost:27017/mosque_directory',
  CORS_ORIGINS: 'http://localhost:5173,http://localhost:5174',
  JWT_SECRET: 'test_jwt_secret_0123456789_abcdef',
  JWT_EXPIRES_IN: '1d',
  COOKIE_NAME: 'admin_token',
  ...cloudinary,
};

// Minimal source with only the required (no-default) fields present.
const minimalSource = {
  MONGODB_URI: 'mongodb://localhost:27017/mosque_directory',
  JWT_SECRET: 'test_jwt_secret_0123456789_abcdef',
  ...cloudinary,
};

describe('parseEnv', () => {
  it('parses valid environment values, coercing PORT to a number', () => {
    const env = parseEnv(validSource);

    expect(env.NODE_ENV).toBe('test');
    expect(env.PORT).toBe(5000);
    expect(typeof env.PORT).toBe('number');
    expect(env.MONGODB_URI).toBe('mongodb://localhost:27017/mosque_directory');
    expect(env.JWT_SECRET).toBe('test_jwt_secret_0123456789_abcdef');
    expect(env.JWT_EXPIRES_IN).toBe('1d');
    expect(env.COOKIE_NAME).toBe('admin_token');
  });

  it('parses CORS_ORIGINS into a trimmed array', () => {
    const env = parseEnv({ ...validSource, CORS_ORIGINS: 'http://localhost:5173, http://localhost:5174' });

    expect(Array.isArray(env.CORS_ORIGINS)).toBe(true);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:5173', 'http://localhost:5174']);
  });

  it('applies sensible defaults for optional values', () => {
    const env = parseEnv(minimalSource);

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(5000);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:5173', 'http://localhost:5174']);
    expect(env.JWT_EXPIRES_IN).toBe('1d');
    expect(env.COOKIE_NAME).toBe('admin_token');
    expect(env.isDevelopment).toBe(true);
    expect(env.isProduction).toBe(false);
  });

  it('fails clearly when MONGODB_URI is missing', () => {
    expect(() => parseEnv({ ...cloudinary, JWT_SECRET: minimalSource.JWT_SECRET })).toThrowError(
      /MONGODB_URI/,
    );
  });

  it('fails clearly when MONGODB_URI is not a valid connection string', () => {
    expect(() =>
      parseEnv({ ...cloudinary, MONGODB_URI: 'not-a-mongo-uri', JWT_SECRET: minimalSource.JWT_SECRET }),
    ).toThrowError(/MONGODB_URI/);
  });

  it('fails clearly when a Cloudinary credential is missing', () => {
    const { CLOUDINARY_API_SECRET, ...rest } = validSource;
    void CLOUDINARY_API_SECRET;
    expect(() => parseEnv(rest)).toThrowError(/CLOUDINARY_API_SECRET/);
  });

  it('fails clearly when PORT is not a valid number', () => {
    expect(() => parseEnv({ ...minimalSource, PORT: 'not-a-number' })).toThrowError(/PORT/i);
  });

  it('fails clearly when JWT_SECRET is missing', () => {
    expect(() => parseEnv({ MONGODB_URI: minimalSource.MONGODB_URI })).toThrowError(/JWT_SECRET/);
  });

  it('fails clearly when JWT_SECRET is too short', () => {
    expect(() => parseEnv({ ...minimalSource, JWT_SECRET: 'short' })).toThrowError(/JWT_SECRET/);
  });

  it('requires CORS_ORIGINS in production (no localhost default is applied)', () => {
    const { CORS_ORIGINS, ...withoutCors } = validSource;
    void CORS_ORIGINS;
    expect(() => parseEnv({ ...withoutCors, NODE_ENV: 'production' })).toThrowError(
      /CORS_ORIGINS/,
    );
  });

  it('accepts explicit CORS_ORIGINS in production', () => {
    const env = parseEnv({
      ...validSource,
      NODE_ENV: 'production',
      CORS_ORIGINS: 'https://directory.example.com,https://admin.example.com',
    });

    expect(env.isProduction).toBe(true);
    expect(env.CORS_ORIGINS).toEqual([
      'https://directory.example.com',
      'https://admin.example.com',
    ]);
  });
});

describe('parseAdminSeedEnv', () => {
  it('parses and normalizes admin seed credentials', () => {
    const creds = parseAdminSeedEnv({
      ADMIN_NAME: '  Site Admin  ',
      ADMIN_EMAIL: '  Admin@Example.COM ',
      ADMIN_PASSWORD: 'SuperSecret123',
    });

    expect(creds.name).toBe('Site Admin');
    expect(creds.email).toBe('admin@example.com');
    expect(creds.password).toBe('SuperSecret123');
  });

  it('fails clearly when an admin seed value is missing', () => {
    expect(() => parseAdminSeedEnv({ ADMIN_NAME: 'x', ADMIN_EMAIL: 'a@b.com' })).toThrowError(
      /ADMIN_PASSWORD/,
    );
  });

  it('fails clearly when the admin password is too short', () => {
    expect(() =>
      parseAdminSeedEnv({ ADMIN_NAME: 'x', ADMIN_EMAIL: 'a@b.com', ADMIN_PASSWORD: 'short' }),
    ).toThrowError(/ADMIN_PASSWORD/);
  });
});
