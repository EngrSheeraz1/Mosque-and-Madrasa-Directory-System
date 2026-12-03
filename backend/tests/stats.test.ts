import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app';
import { AdminModel } from '../src/models/admin.model';
import { MosqueModel } from '../src/models/mosque.model';
import { seedAdmin } from '../scripts/seedAdmin';
import { startMemoryMongo, type MemoryMongo } from './setup';
import { makeTestEnv } from './testEnv';

const env = makeTestEnv();
const app = createApp(env);

const creds = { name: 'Site Admin', email: 'admin@example.com', password: 'SuperSecret123' };
const validTimings = {
  fajr: '05:00',
  zuhr: '12:30',
  asr: '16:00',
  maghrib: '18:30',
  isha: '20:00',
  jumuah: '13:30',
};

let mem: MemoryMongo;

beforeAll(async () => {
  mem = await startMemoryMongo();
  await mongoose.connect(mem.uri);
  await MosqueModel.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

beforeEach(async () => {
  await seedAdmin({ credentials: creds });
});

afterEach(async () => {
  await MosqueModel.deleteMany({});
  await AdminModel.deleteMany({});
});

async function loginCookie(): Promise<string> {
  const res = await request(app)
    .post('/api/admin/login')
    .send({ email: creds.email, password: creds.password });
  return String(res.headers['set-cookie']?.[0] ?? '');
}

let coordSeq = 0;
async function seedMosque(overrides: Record<string, unknown> = {}) {
  // Vary coordinates so nothing collides on the 2dsphere index.
  coordSeq += 1;
  return MosqueModel.create({
    mosqueName: 'Mosque',
    imamName: 'Imam',
    address: 'Some Address',
    city: 'Islamabad',
    area: 'F-8',
    contactNumber: '+92 300 1111111',
    hasMadrasa: false,
    prayerTimings: validTimings,
    location: { type: 'Point', coordinates: [73 + coordSeq * 0.001, 33 + coordSeq * 0.001] },
    ...overrides,
  });
}

// ─────────────────────────────────────────────────────────────
// Authentication
// ─────────────────────────────────────────────────────────────
describe('GET /api/admin/stats authentication', () => {
  it('unauthenticated request → 401', async () => {
    const res = await request(app).get('/api/admin/stats');
    expect(res.status).toBe(401);
  });

  it('authenticated request → 200', async () => {
    const cookie = await loginCookie();
    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  it('rejects an invalid/tampered token with 401', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Cookie', ['admin_token=not.a.valid.jwt']);
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────
// Empty database
// ─────────────────────────────────────────────────────────────
describe('GET /api/admin/stats on an empty database', () => {
  it('returns all zeros', async () => {
    const cookie = await loginCookie();
    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ totalMosques: 0, totalCities: 0, totalMadaris: 0 });
  });
});

// ─────────────────────────────────────────────────────────────
// Counts
// ─────────────────────────────────────────────────────────────
describe('GET /api/admin/stats counts', () => {
  it('totalMosques counts all mosque documents', async () => {
    const cookie = await loginCookie();
    await seedMosque({ city: 'Lahore' });
    await seedMosque({ city: 'Karachi' });
    await seedMosque({ city: 'Multan' });

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.body.data.totalMosques).toBe(3);
  });

  it('totalMadaris counts only hasMadrasa=true (false is excluded)', async () => {
    const cookie = await loginCookie();
    await seedMosque({ city: 'Lahore', hasMadrasa: true, madrasaName: 'Madrasa A' });
    await seedMosque({ city: 'Karachi', hasMadrasa: true, madrasaName: 'Madrasa B' });
    await seedMosque({ city: 'Multan', hasMadrasa: false });

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.body.data.totalMosques).toBe(3);
    expect(res.body.data.totalMadaris).toBe(2);
  });
});

// ─────────────────────────────────────────────────────────────
// Normalized cities
// ─────────────────────────────────────────────────────────────
describe('GET /api/admin/stats normalized cities', () => {
  it('treats "Islamabad", "islamabad", and "  ISLAMABAD  " as one city', async () => {
    const cookie = await loginCookie();
    await seedMosque({ city: 'Islamabad' });
    await seedMosque({ city: 'islamabad' });
    await seedMosque({ city: '  ISLAMABAD  ' });

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.body.data.totalMosques).toBe(3);
    expect(res.body.data.totalCities).toBe(1);
  });

  it('collapses repeated internal whitespace to the same city', async () => {
    const cookie = await loginCookie();
    await seedMosque({ city: 'New Islamabad' });
    await seedMosque({ city: 'New    Islamabad' });

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.body.data.totalCities).toBe(1);
  });

  it('counts multiple distinct normalized cities correctly', async () => {
    const cookie = await loginCookie();
    await seedMosque({ city: 'Islamabad' });
    await seedMosque({ city: 'Lahore' });
    await seedMosque({ city: 'Karachi' });

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.body.data.totalCities).toBe(3);
  });

  it('duplicate mosques in the same city do not increase totalCities', async () => {
    const cookie = await loginCookie();
    await seedMosque({ city: 'Lahore' });
    await seedMosque({ city: 'Lahore' });
    await seedMosque({ city: 'lahore' });

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.body.data.totalMosques).toBe(3);
    expect(res.body.data.totalCities).toBe(1);
  });
});

// ─────────────────────────────────────────────────────────────
// Defensive handling
// ─────────────────────────────────────────────────────────────
describe('GET /api/admin/stats defensive handling', () => {
  it('ignores missing / null / empty cityKey values (malformed legacy data)', async () => {
    const cookie = await loginCookie();
    // One valid, normally-created mosque → one real city.
    await seedMosque({ city: 'Lahore' });

    // Malformed legacy rows inserted directly (native driver bypasses the hook).
    const now = new Date();
    const base = {
      mosqueName: 'Legacy',
      imamName: 'Imam',
      address: 'Addr',
      city: 'Ghost',
      area: 'Area',
      contactNumber: '000',
      hasMadrasa: false,
      prayerTimings: validTimings,
      location: { type: 'Point', coordinates: [70, 30] },
      createdAt: now,
      updatedAt: now,
    };
    await MosqueModel.collection.insertMany([
      { ...base, cityKey: '' }, // empty
      { ...base, cityKey: null }, // null
      { ...base }, // missing cityKey entirely
    ]);

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(res.body.data.totalMosques).toBe(4); // all four docs exist
    expect(res.body.data.totalCities).toBe(1); // only 'lahore' counts
  });

  it('returns non-negative integers', async () => {
    const cookie = await loginCookie();
    await seedMosque({ city: 'Lahore', hasMadrasa: true, madrasaName: 'M' });

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    const { totalMosques, totalCities, totalMadaris } = res.body.data;
    for (const value of [totalMosques, totalCities, totalMadaris]) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
    }
  });

  it('exposes only totalMosques, totalCities, totalMadaris (no internals)', async () => {
    const cookie = await loginCookie();
    await seedMosque({ city: 'Lahore' });

    const res = await request(app).get('/api/admin/stats').set('Cookie', cookie);
    expect(Object.keys(res.body.data).sort()).toEqual(['totalCities', 'totalMadaris', 'totalMosques']);
    expect(JSON.stringify(res.body)).not.toContain('cityKey');
  });
});
