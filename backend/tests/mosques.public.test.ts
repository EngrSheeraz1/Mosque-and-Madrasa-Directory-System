import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app';
import { MosqueModel } from '../src/models/mosque.model';
import { startMemoryMongo, type MemoryMongo } from './setup';
import { makeTestEnv } from './testEnv';

const env = makeTestEnv();

const app = createApp(env);

type MosqueOverrides = Record<string, unknown>;

function makeMosque(overrides: MosqueOverrides = {}): Record<string, unknown> {
  return {
    mosqueName: 'Test Mosque',
    imamName: 'Imam Test',
    address: '123 Test Street',
    city: 'Islamabad',
    area: 'F-8',
    contactNumber: '+92 300 1234567',
    hasMadrasa: false,
    prayerTimings: {
      fajr: '05:00',
      zuhr: '12:30',
      asr: '16:00',
      maghrib: '18:30',
      isha: '20:00',
      jumuah: '13:30',
    },
    location: { type: 'Point', coordinates: [73.05, 33.7] },
    ...overrides,
  };
}

let mem: MemoryMongo;

beforeAll(async () => {
  mem = await startMemoryMongo();
  await mongoose.connect(mem.uri);
  await MosqueModel.init(); // build indexes (needed for the index test)
});

afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

afterEach(async () => {
  await MosqueModel.deleteMany({});
});

// ─────────────────────────────────────────────────────────────
// Model
// ─────────────────────────────────────────────────────────────
describe('Mosque model', () => {
  it('derives normalized cityKey/areaKey and collapses whitespace', async () => {
    const doc = await MosqueModel.create(
      makeMosque({ city: '  New   Islamabad  ', area: '  Model   Town ' }),
    );
    expect(doc.cityKey).toBe('new islamabad');
    expect(doc.areaKey).toBe('model town');
  });

  it('clears madrasaName when hasMadrasa is false', async () => {
    const doc = await MosqueModel.create(
      makeMosque({ hasMadrasa: false, madrasaName: 'Should Be Cleared' }),
    );
    expect(doc.madrasaName).toBeUndefined();
  });

  it('requires madrasaName when hasMadrasa is true', async () => {
    await expect(MosqueModel.create(makeMosque({ hasMadrasa: true }))).rejects.toThrow(
      /madrasaName/i,
    );
  });

  it('keeps madrasaName when hasMadrasa is true and it is provided', async () => {
    const doc = await MosqueModel.create(
      makeMosque({ hasMadrasa: true, madrasaName: 'Al-Noor Madrasa' }),
    );
    expect(doc.madrasaName).toBe('Al-Noor Madrasa');
  });

  it('keeps contactNumber as a string (never a number)', async () => {
    const doc = await MosqueModel.create(makeMosque({ contactNumber: '+92 300 1234567' }));
    expect(typeof doc.contactNumber).toBe('string');
    expect(doc.contactNumber).toBe('+92 300 1234567');
  });

  it('stores GeoJSON coordinates as [longitude, latitude]', async () => {
    const doc = await MosqueModel.create(
      makeMosque({ location: { type: 'Point', coordinates: [73.05, 33.7] } }),
    );
    expect(doc.location?.type).toBe('Point');
    expect(doc.location?.coordinates[0]).toBe(73.05); // longitude
    expect(doc.location?.coordinates[1]).toBe(33.7); // latitude
  });

  it('enforces required fields', async () => {
    const { mosqueName, ...withoutName } = makeMosque();
    void mosqueName;
    await expect(MosqueModel.create(withoutName)).rejects.toThrow(/mosqueName/i);
  });

  it('has the required indexes (2dsphere + cityKey + areaKey + createdAt desc)', async () => {
    const indexes = await MosqueModel.collection.indexes();
    const keys = indexes.map((i) => i.key as Record<string, unknown>);

    expect(keys.some((k) => k.location === '2dsphere')).toBe(true);
    expect(keys.some((k) => k.cityKey === 1)).toBe(true);
    expect(keys.some((k) => k.areaKey === 1)).toBe(true);
    expect(keys.some((k) => k.createdAt === -1)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────
// GET /api/mosques
// ─────────────────────────────────────────────────────────────
describe('GET /api/mosques', () => {
  it('returns default pagination meta', async () => {
    await MosqueModel.create([makeMosque(), makeMosque(), makeMosque()]);

    const res = await request(app).get('/api/mosques');
    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 1, limit: 12, total: 3, totalPages: 1 });
    expect(res.body.data).toHaveLength(3);
  });

  it('honors custom page and limit with correct meta', async () => {
    await MosqueModel.create([
      makeMosque(),
      makeMosque(),
      makeMosque(),
      makeMosque(),
      makeMosque(),
    ]);

    const res = await request(app).get('/api/mosques').query({ page: 2, limit: 2 });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
  });

  it('accepts limit=50 (max boundary) and reflects it in meta', async () => {
    await MosqueModel.create(makeMosque());
    const res = await request(app).get('/api/mosques').query({ limit: 50 });
    expect(res.status).toBe(200);
    expect(res.body.meta.limit).toBe(50);
  });

  it('rejects limit=51 (above the maximum) with 400 — never clamps', async () => {
    const res = await request(app).get('/api/mosques').query({ limit: 51 });
    expect(res.status).toBe(400);
  });

  it('rejects very large limit values with 400', async () => {
    const res = await request(app).get('/api/mosques').query({ limit: 100000 });
    expect(res.status).toBe(400);
  });

  it('returns an empty result set cleanly', async () => {
    const res = await request(app).get('/api/mosques');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta).toEqual({ page: 1, limit: 12, total: 0, totalPages: 0 });
  });

  it('filters by city case-insensitively', async () => {
    await MosqueModel.create([makeMosque({ city: 'Islamabad' }), makeMosque({ city: 'Lahore' })]);
    const res = await request(app).get('/api/mosques').query({ city: 'ISLAMABAD' });
    expect(res.body.meta.total).toBe(1);
    expect(res.body.data[0].city).toBe('Islamabad');
  });

  it('filters by city ignoring extra whitespace', async () => {
    await MosqueModel.create(makeMosque({ city: 'New Islamabad' }));
    const res = await request(app).get('/api/mosques').query({ city: '  new   islamabad ' });
    expect(res.body.meta.total).toBe(1);
  });

  it('filters by area case-insensitively', async () => {
    await MosqueModel.create([makeMosque({ area: 'Model Town' }), makeMosque({ area: 'Gulberg' })]);
    const res = await request(app).get('/api/mosques').query({ area: 'model town' });
    expect(res.body.meta.total).toBe(1);
    expect(res.body.data[0].area).toBe('Model Town');
  });

  it('q searches mosqueName', async () => {
    await MosqueModel.create([
      makeMosque({ mosqueName: 'Grand Jamia' }),
      makeMosque({ mosqueName: 'Other Masjid' }),
    ]);
    const res = await request(app).get('/api/mosques').query({ q: 'grand' });
    expect(res.body.meta.total).toBe(1);
    expect(res.body.data[0].mosqueName).toBe('Grand Jamia');
  });

  it('q searches city', async () => {
    await MosqueModel.create([makeMosque({ city: 'Lahore' }), makeMosque({ city: 'Karachi' })]);
    const res = await request(app).get('/api/mosques').query({ q: 'lahore' });
    expect(res.body.meta.total).toBe(1);
  });

  it('q searches area', async () => {
    await MosqueModel.create([makeMosque({ area: 'Gulberg' }), makeMosque({ area: 'Saddar' })]);
    const res = await request(app).get('/api/mosques').query({ q: 'gulberg' });
    expect(res.body.meta.total).toBe(1);
  });

  it('escapes regex-special characters (no injection / ReDoS)', async () => {
    await MosqueModel.create([
      makeMosque({ mosqueName: 'Alpha' }),
      makeMosque({ mosqueName: 'Beta' }),
    ]);
    // If ".*" were treated as a regex it would match everything; escaped, it matches nothing.
    const res = await request(app).get('/api/mosques').query({ q: '.*' });
    expect(res.body.meta.total).toBe(0);
  });

  it('matches literal special characters when they really appear', async () => {
    await MosqueModel.create(makeMosque({ mosqueName: 'Al-Noor (Masjid)' }));
    const res = await request(app).get('/api/mosques').query({ q: '(Masjid)' });
    expect(res.body.meta.total).toBe(1);
  });

  it('combines q + city + area filters', async () => {
    await MosqueModel.create([
      makeMosque({ mosqueName: 'Jamia Lahore', city: 'Lahore', area: 'Gulberg' }),
      makeMosque({ mosqueName: 'Jamia Karachi', city: 'Karachi', area: 'Gulberg' }),
      makeMosque({ mosqueName: 'Other', city: 'Lahore', area: 'Gulberg' }),
    ]);
    const res = await request(app)
      .get('/api/mosques')
      .query({ q: 'jamia', city: 'lahore', area: 'gulberg' });
    expect(res.body.meta.total).toBe(1);
    expect(res.body.data[0].mosqueName).toBe('Jamia Lahore');
  });

  it('sort=latest orders by createdAt descending', async () => {
    const oldest = await MosqueModel.create(makeMosque({ mosqueName: 'Oldest' }));
    const middle = await MosqueModel.create(makeMosque({ mosqueName: 'Middle' }));
    const newest = await MosqueModel.create(makeMosque({ mosqueName: 'Newest' }));
    await MosqueModel.updateOne({ _id: oldest._id }, { $set: { createdAt: new Date('2020-01-01') } }, { timestamps: false });
    await MosqueModel.updateOne({ _id: middle._id }, { $set: { createdAt: new Date('2021-01-01') } }, { timestamps: false });
    await MosqueModel.updateOne({ _id: newest._id }, { $set: { createdAt: new Date('2022-01-01') } }, { timestamps: false });

    const res = await request(app).get('/api/mosques').query({ sort: 'latest' });
    expect(res.body.data.map((m: { mosqueName: string }) => m.mosqueName)).toEqual([
      'Newest',
      'Middle',
      'Oldest',
    ]);
  });

  it.each([
    ['page', { page: 0 }],
    ['negative page', { page: -1 }],
    ['limit', { limit: 0 }],
    ['negative limit', { limit: -5 }],
    ['non-numeric limit', { limit: 'abc' }],
    ['sort', { sort: 'oldest' }],
  ])('returns 400 for invalid %s', async (_label, query) => {
    const res = await request(app).get('/api/mosques').query(query);
    expect(res.status).toBe(400);
    expect(typeof res.body.message).toBe('string');
  });

  it('does not expose internal fields (cityKey/areaKey/__v)', async () => {
    await MosqueModel.create(makeMosque());
    const res = await request(app).get('/api/mosques');
    const item = res.body.data[0];
    expect(item.cityKey).toBeUndefined();
    expect(item.areaKey).toBeUndefined();
    expect(item.__v).toBeUndefined();
  });
});

// ─────────────────────────────────────────────────────────────
// GET /api/mosques/search
// ─────────────────────────────────────────────────────────────
describe('GET /api/mosques/search', () => {
  it('returns the same envelope as the list endpoint', async () => {
    await MosqueModel.create([makeMosque({ mosqueName: 'Grand Jamia' }), makeMosque()]);
    const res = await request(app).get('/api/mosques/search').query({ q: 'grand' });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 12, total: 1 });
  });

  it('is not captured by the /:id route', async () => {
    const res = await request(app).get('/api/mosques/search');
    expect(res.status).toBe(200); // not 400 (invalid id) or 404
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('rejects limit=51 with 400 (same boundary as the list endpoint)', async () => {
    const res = await request(app).get('/api/mosques/search').query({ limit: 51 });
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────
// GET /api/mosques/:id
// ─────────────────────────────────────────────────────────────
describe('GET /api/mosques/:id', () => {
  it('returns a single existing mosque', async () => {
    const created = await MosqueModel.create(makeMosque({ mosqueName: 'Detail Mosque' }));
    const res = await request(app).get(`/api/mosques/${created.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(created.id);
    expect(res.body.data.mosqueName).toBe('Detail Mosque');
  });

  it('returns 404 for a valid but nonexistent ObjectId', async () => {
    const missingId = new mongoose.Types.ObjectId().toString();
    const res = await request(app).get(`/api/mosques/${missingId}`);
    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed ObjectId', async () => {
    const res = await request(app).get('/api/mosques/not-a-valid-object-id');
    expect(res.status).toBe(400);
  });

  it('does not expose internal fields on the detail response', async () => {
    const created = await MosqueModel.create(makeMosque());
    const res = await request(app).get(`/api/mosques/${created.id}`);
    expect(res.body.data.cityKey).toBeUndefined();
    expect(res.body.data.areaKey).toBeUndefined();
    expect(res.body.data.__v).toBeUndefined();
  });
});

// ─────────────────────────────────────────────────────────────
// GET /api/mosques/nearby ($geoNear)
// ─────────────────────────────────────────────────────────────
describe('GET /api/mosques/nearby — validation', () => {
  it.each([
    ['missing lng', { lat: 33 }],
    ['missing lat', { lng: 73 }],
    ['non-numeric lng', { lng: 'abc', lat: 33 }],
    ['non-numeric lat', { lng: 73, lat: 'xyz' }],
    ['lng below -180', { lng: -181, lat: 33 }],
    ['lng above 180', { lng: 181, lat: 33 }],
    ['lat below -90', { lng: 73, lat: -91 }],
    ['lat above 90', { lng: 73, lat: 91 }],
    ['maxDistance=0', { lng: 73, lat: 33, maxDistance: 0 }],
    ['negative maxDistance', { lng: 73, lat: 33, maxDistance: -100 }],
    ['maxDistance above the maximum', { lng: 73, lat: 33, maxDistance: 50001 }],
    ['limit=0', { lng: 73, lat: 33, limit: 0 }],
    ['limit=51', { lng: 73, lat: 33, limit: 51 }],
  ])('returns 400 for %s', async (_label, query) => {
    const res = await request(app).get('/api/mosques/nearby').query(query);
    expect(res.status).toBe(400);
  });

  it('accepts limit=50 (max boundary)', async () => {
    const res = await request(app).get('/api/mosques/nearby').query({ lng: 73, lat: 33, limit: 50 });
    expect(res.status).toBe(200);
  });
});

describe('GET /api/mosques/nearby — geospatial behavior', () => {
  const at = (lng: number, lat: number, name: string) =>
    makeMosque({ mosqueName: name, location: { type: 'Point', coordinates: [lng, lat] } });

  it('returns nearby mosques ordered by ascending distance', async () => {
    await MosqueModel.create([
      at(73.0, 33.03, 'Far'), // ~3.3 km
      at(73.0, 33.0, 'Here'), // 0 km
      at(73.0, 33.01, 'Near'), // ~1.1 km
    ]);
    const res = await request(app)
      .get('/api/mosques/nearby')
      .query({ lng: 73.0, lat: 33.0, maxDistance: 10000 });

    expect(res.status).toBe(200);
    expect(res.body.data.map((m: { mosqueName: string }) => m.mosqueName)).toEqual([
      'Here',
      'Near',
      'Far',
    ]);
    const dists = res.body.data.map((m: { distanceMeters: number }) => m.distanceMeters);
    expect(dists[0]).toBeLessThan(dists[1]);
    expect(dists[1]).toBeLessThan(dists[2]);
  });

  it('excludes mosques outside maxDistance', async () => {
    await MosqueModel.create([at(73.0, 33.0, 'In'), at(73.0, 33.05, 'Out')]); // Out ~5.5 km
    const res = await request(app)
      .get('/api/mosques/nearby')
      .query({ lng: 73.0, lat: 33.0, maxDistance: 2000 });
    expect(res.body.data.map((m: { mosqueName: string }) => m.mosqueName)).toEqual(['In']);
  });

  it('respects the limit (returns the nearest N)', async () => {
    await MosqueModel.create([
      at(73.0, 33.001, 'A'),
      at(73.0, 33.002, 'B'),
      at(73.0, 33.003, 'C'),
    ]);
    const res = await request(app)
      .get('/api/mosques/nearby')
      .query({ lng: 73.0, lat: 33.0, limit: 1 });
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].mosqueName).toBe('A');
  });

  it('returns an empty data array when nothing is nearby (HTTP 200)', async () => {
    await MosqueModel.create(at(73.0, 33.0, 'Only'));
    const res = await request(app)
      .get('/api/mosques/nearby')
      .query({ lng: 0, lat: 0, maxDistance: 1000 });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('reports distanceMeters correct within tolerance (~1.1 km for 0.01° lat)', async () => {
    await MosqueModel.create(at(73.0, 33.01, 'OneKm'));
    const res = await request(app).get('/api/mosques/nearby').query({ lng: 73.0, lat: 33.0 });
    const d = res.body.data[0].distanceMeters;
    expect(typeof d).toBe('number');
    expect(d).toBeGreaterThan(1050);
    expect(d).toBeLessThan(1180);
  });

  it('distanceKm follows the documented rounding rule (metres/1000, 2 dp)', async () => {
    await MosqueModel.create(at(73.0, 33.01, 'X'));
    const res = await request(app).get('/api/mosques/nearby').query({ lng: 73.0, lat: 33.0 });
    const m = res.body.data[0];
    expect(m.distanceKm).toBe(Math.round((m.distanceMeters / 1000) * 100) / 100);
  });

  it('uses [lng, lat] ordering — swapping the coordinates changes the result', async () => {
    await MosqueModel.create(at(73.0, 33.0, 'Target'));

    const correct = await request(app)
      .get('/api/mosques/nearby')
      .query({ lng: 73.0, lat: 33.0, maxDistance: 5000 });
    expect(correct.body.data.map((m: { mosqueName: string }) => m.mosqueName)).toEqual(['Target']);

    // [33, 73] is thousands of km away — proves the service is not swapping lat/lng.
    const swapped = await request(app)
      .get('/api/mosques/nearby')
      .query({ lng: 33.0, lat: 73.0, maxDistance: 5000 });
    expect(swapped.body.data).toEqual([]);
  });

  it('does not expose internal fields (cityKey/areaKey/__v)', async () => {
    await MosqueModel.create(at(73.0, 33.0, 'Clean'));
    const res = await request(app).get('/api/mosques/nearby').query({ lng: 73.0, lat: 33.0 });
    const item = res.body.data[0];
    expect(item.cityKey).toBeUndefined();
    expect(item.areaKey).toBeUndefined();
    expect(item.__v).toBeUndefined();
    expect(typeof item.distanceMeters).toBe('number');
    expect(typeof item.distanceKm).toBe('number');
  });

  it('is not captured by the /:id route', async () => {
    const res = await request(app).get('/api/mosques/nearby').query({ lng: 73.0, lat: 33.0 });
    expect(res.status).toBe(200); // handled by /nearby, not /:id (which would 400)
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});
