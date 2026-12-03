import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { makeTestEnv } from './testEnv';

// The app is built from an injected, validated env config — no port is opened
// and no database is touched. This proves the Express app can be imported and
// exercised by Supertest without starting a real listening server.
const app = createApp(makeTestEnv());

describe('GET /api/health', () => {
  it('returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });

  it('responds with { status: "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body.status).toBe('ok');
  });

  it('applies the general API rate limiter (standard RateLimit headers present)', async () => {
    const res = await request(app).get('/api/health');
    // draft-7 standardHeaders emit a combined `RateLimit` header + policy.
    const hasRateLimitHeader =
      res.headers['ratelimit'] !== undefined ||
      res.headers['ratelimit-policy'] !== undefined ||
      res.headers['ratelimit-limit'] !== undefined;
    expect(hasRateLimitHeader).toBe(true);
  });
});

describe('unknown routes', () => {
  it('returns a 404 JSON error envelope', async () => {
    const res = await request(app).get('/api/this-route-does-not-exist');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
  });
});
