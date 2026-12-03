import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app';
import { AdminModel } from '../src/models/admin.model';
import { MosqueModel } from '../src/models/mosque.model';
import { seedAdmin } from '../scripts/seedAdmin';
import { startMemoryMongo, type MemoryMongo } from './setup';
import { makeTestEnv } from './testEnv';
import { destroyImage, uploadImageBuffer } from '../src/services/cloudinary.service';

// Cloudinary is fully mocked — NO real network calls in the suite.
vi.mock('../src/services/cloudinary.service', () => ({
  uploadImageBuffer: vi.fn(),
  destroyImage: vi.fn(),
  MOSQUE_IMAGE_FOLDER: 'mosque-directory/mosques',
}));

const uploadMock = vi.mocked(uploadImageBuffer);
const destroyMock = vi.mocked(destroyImage);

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
const NEW_IMAGE = { url: 'https://cdn.example/new.jpg', publicId: 'mosque-directory/mosques/new' };
const IMG_BUFFER = Buffer.from('fake-image-bytes');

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
  uploadMock.mockReset();
  destroyMock.mockReset();
  uploadMock.mockResolvedValue(NEW_IMAGE);
  destroyMock.mockResolvedValue(undefined);
});

afterEach(async () => {
  vi.restoreAllMocks(); // restore any prototype spies (e.g. save)
  await MosqueModel.deleteMany({});
  await AdminModel.deleteMany({});
});

async function loginCookie(): Promise<string> {
  const res = await request(app)
    .post('/api/admin/login')
    .send({ email: creds.email, password: creds.password });
  return String(res.headers['set-cookie']?.[0] ?? '');
}

function baseFields(): Record<string, string> {
  return {
    mosqueName: 'Test Mosque',
    imamName: 'Imam Test',
    address: '123 Test Street',
    city: 'Islamabad',
    area: 'F-8',
    contactNumber: '+92 300 1234567',
    hasMadrasa: 'false',
    latitude: '33.7',
    longitude: '73.06',
    prayerTimings: JSON.stringify(validTimings),
  };
}

interface ImageAttach {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

function buildMultipart(
  base: request.Test,
  fields: Record<string, string>,
  image?: ImageAttach,
): request.Test {
  let req = base;
  for (const [key, value] of Object.entries(fields)) {
    req = req.field(key, value);
  }
  if (image) {
    req = req.attach('image', image.buffer, { filename: image.filename, contentType: image.contentType });
  }
  return req;
}

async function seedMosque(overrides: Record<string, unknown> = {}) {
  return MosqueModel.create({
    mosqueName: 'Existing Mosque',
    imamName: 'Imam Existing',
    address: 'Existing Address',
    city: 'Islamabad',
    area: 'F-8',
    contactNumber: '+92 300 1111111',
    hasMadrasa: false,
    prayerTimings: validTimings,
    location: { type: 'Point', coordinates: [73.06, 33.7] },
    ...overrides,
  });
}

// ─────────────────────────────────────────────────────────────
// Authentication
// ─────────────────────────────────────────────────────────────
describe('mosque write routes require authentication', () => {
  it('unauthenticated POST → 401', async () => {
    const res = await buildMultipart(request(app).post('/api/mosques'), baseFields());
    expect(res.status).toBe(401);
  });

  it('unauthenticated PUT → 401', async () => {
    const id = new mongoose.Types.ObjectId().toString();
    const res = await buildMultipart(request(app).put(`/api/mosques/${id}`), baseFields());
    expect(res.status).toBe(401);
  });

  it('unauthenticated DELETE → 401', async () => {
    const id = new mongoose.Types.ObjectId().toString();
    const res = await request(app).delete(`/api/mosques/${id}`);
    expect(res.status).toBe(401);
  });

  it('authenticated create succeeds (201)', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(
      request(app).post('/api/mosques').set('Cookie', cookie),
      baseFields(),
    );
    expect(res.status).toBe(201);
    expect(res.body.data.mosqueName).toBe('Test Mosque');
  });
});

// ─────────────────────────────────────────────────────────────
// Prayer timings (mandatory, non-empty, valid JSON)
// ─────────────────────────────────────────────────────────────
describe('prayer timings validation', () => {
  const TIMING_KEYS = ['fajr', 'zuhr', 'asr', 'maghrib', 'isha', 'jumuah'] as const;

  it('creates only when all six timings are present', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(
      request(app).post('/api/mosques').set('Cookie', cookie),
      baseFields(),
    );
    expect(res.status).toBe(201);
    expect(res.body.data.prayerTimings).toMatchObject(validTimings);
  });

  it.each(TIMING_KEYS)('missing prayer timing "%s" → 400', async (key) => {
    const cookie = await loginCookie();
    const timings: Record<string, string> = { ...validTimings };
    delete timings[key];
    const res = await buildMultipart(request(app).post('/api/mosques').set('Cookie', cookie), {
      ...baseFields(),
      prayerTimings: JSON.stringify(timings),
    });
    expect(res.status).toBe(400);
  });

  it('whitespace-only timing → 400', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(request(app).post('/api/mosques').set('Cookie', cookie), {
      ...baseFields(),
      prayerTimings: JSON.stringify({ ...validTimings, fajr: '   ' }),
    });
    expect(res.status).toBe(400);
  });

  it('invalid prayerTimings JSON → 400 (not 500)', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(request(app).post('/api/mosques').set('Cookie', cookie), {
      ...baseFields(),
      prayerTimings: 'not-valid-json{',
    });
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────
// Create
// ─────────────────────────────────────────────────────────────
describe('POST /api/mosques', () => {
  it('creates a mosque with location [longitude, latitude]', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(
      request(app).post('/api/mosques').set('Cookie', cookie),
      { ...baseFields(), latitude: '33.7', longitude: '73.06' },
    );
    expect(res.status).toBe(201);
    expect(res.body.data.location.coordinates).toEqual([73.06, 33.7]);
  });

  it('keeps contactNumber as a string', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(request(app).post('/api/mosques').set('Cookie', cookie), {
      ...baseFields(),
      contactNumber: '+92 300 1234567',
    });
    expect(typeof res.body.data.contactNumber).toBe('string');
    expect(res.body.data.contactNumber).toBe('+92 300 1234567');
  });

  it('clears madrasaName when hasMadrasa=false', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(request(app).post('/api/mosques').set('Cookie', cookie), {
      ...baseFields(),
      hasMadrasa: 'false',
      madrasaName: 'Should Be Cleared',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.madrasaName).toBeUndefined();
  });

  it('rejects hasMadrasa=true without madrasaName (400)', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(request(app).post('/api/mosques').set('Cookie', cookie), {
      ...baseFields(),
      hasMadrasa: 'true',
    });
    expect(res.status).toBe(400);
  });

  it('allows omitting the optional image (no Cloudinary call)', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(
      request(app).post('/api/mosques').set('Cookie', cookie),
      baseFields(),
    );
    expect(res.status).toBe(201);
    expect(res.body.data.image).toBeUndefined();
    expect(uploadMock).not.toHaveBeenCalled();
  });

  it('persists url + publicId when an image is uploaded', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(
      request(app).post('/api/mosques').set('Cookie', cookie),
      baseFields(),
      { buffer: IMG_BUFFER, filename: 'mosque.jpg', contentType: 'image/jpeg' },
    );
    expect(res.status).toBe(201);
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(res.body.data.image).toEqual(NEW_IMAGE);
  });

  it('rejects an invalid file type (SVG) with 400 and no Cloudinary call', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(
      request(app).post('/api/mosques').set('Cookie', cookie),
      baseFields(),
      { buffer: IMG_BUFFER, filename: 'mosque.svg', contentType: 'image/svg+xml' },
    );
    expect(res.status).toBe(400);
    expect(uploadMock).not.toHaveBeenCalled();
  });

  it('rejects an oversized file (>5 MB) with 400', async () => {
    const cookie = await loginCookie();
    const big = Buffer.alloc(6 * 1024 * 1024, 0);
    const res = await buildMultipart(
      request(app).post('/api/mosques').set('Cookie', cookie),
      baseFields(),
      { buffer: big, filename: 'big.jpg', contentType: 'image/jpeg' },
    );
    expect(res.status).toBe(400);
  });

  it('does NOT call Cloudinary when field validation fails', async () => {
    const cookie = await loginCookie();
    const { mosqueName, ...withoutName } = baseFields();
    void mosqueName;
    const res = await buildMultipart(
      request(app).post('/api/mosques').set('Cookie', cookie),
      withoutName,
      { buffer: IMG_BUFFER, filename: 'mosque.jpg', contentType: 'image/jpeg' },
    );
    expect(res.status).toBe(400);
    expect(uploadMock).not.toHaveBeenCalled();
  });

  it('destroys the newly-uploaded image if the DB save fails', async () => {
    const cookie = await loginCookie();
    vi.spyOn(MosqueModel.prototype, 'save').mockRejectedValueOnce(new Error('DB down'));

    const res = await buildMultipart(
      request(app).post('/api/mosques').set('Cookie', cookie),
      baseFields(),
      { buffer: IMG_BUFFER, filename: 'mosque.jpg', contentType: 'image/jpeg' },
    );

    expect(res.status).toBe(500);
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(destroyMock).toHaveBeenCalledWith(NEW_IMAGE.publicId);
    expect(await MosqueModel.countDocuments()).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────
// Update
// ─────────────────────────────────────────────────────────────
describe('PUT /api/mosques/:id', () => {
  it('updates normal fields via the save path (hooks run, keys update)', async () => {
    const cookie = await loginCookie();
    const doc = await seedMosque({ city: 'Islamabad' });

    const res = await buildMultipart(
      request(app).put(`/api/mosques/${doc.id}`).set('Cookie', cookie),
      { ...baseFields(), mosqueName: 'Renamed Mosque', city: 'Lahore', area: 'Gulberg' },
    );
    expect(res.status).toBe(200);
    expect(res.body.data.mosqueName).toBe('Renamed Mosque');

    const reloaded = await MosqueModel.findById(doc.id);
    expect(reloaded?.cityKey).toBe('lahore');
    expect(reloaded?.areaKey).toBe('gulberg');
  });

  it('clears an existing madrasaName when hasMadrasa becomes false', async () => {
    const cookie = await loginCookie();
    const doc = await seedMosque({ hasMadrasa: true, madrasaName: 'Old Madrasa' });

    const res = await buildMultipart(
      request(app).put(`/api/mosques/${doc.id}`).set('Cookie', cookie),
      { ...baseFields(), hasMadrasa: 'false' },
    );
    expect(res.status).toBe(200);
    const reloaded = await MosqueModel.findById(doc.id);
    expect(reloaded?.madrasaName).toBeUndefined();
  });

  it('returns 404 for a valid but nonexistent id', async () => {
    const cookie = await loginCookie();
    const id = new mongoose.Types.ObjectId().toString();
    const res = await buildMultipart(
      request(app).put(`/api/mosques/${id}`).set('Cookie', cookie),
      baseFields(),
    );
    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed id', async () => {
    const cookie = await loginCookie();
    const res = await buildMultipart(
      request(app).put('/api/mosques/not-a-valid-id').set('Cookie', cookie),
      baseFields(),
    );
    expect(res.status).toBe(400);
  });

  it('retains the old image when no new image is provided', async () => {
    const cookie = await loginCookie();
    const doc = await seedMosque({ image: { url: 'https://cdn/old.jpg', publicId: 'OLD' } });

    const res = await buildMultipart(
      request(app).put(`/api/mosques/${doc.id}`).set('Cookie', cookie),
      { ...baseFields(), mosqueName: 'Updated No Image' },
    );
    expect(res.status).toBe(200);
    expect(res.body.data.image).toEqual({ url: 'https://cdn/old.jpg', publicId: 'OLD' });
    expect(uploadMock).not.toHaveBeenCalled();
    expect(destroyMock).not.toHaveBeenCalled();
  });

  it('saves the new image BEFORE destroying the old one', async () => {
    const cookie = await loginCookie();
    const doc = await seedMosque({ image: { url: 'https://cdn/old.jpg', publicId: 'OLD' } });

    const res = await buildMultipart(
      request(app).put(`/api/mosques/${doc.id}`).set('Cookie', cookie),
      baseFields(),
      { buffer: IMG_BUFFER, filename: 'new.jpg', contentType: 'image/jpeg' },
    );
    expect(res.status).toBe(200);
    expect(res.body.data.image).toEqual(NEW_IMAGE); // DB now points at the new image
    expect(destroyMock).toHaveBeenCalledWith('OLD'); // old destroyed only after save
  });

  it('on DB failure after a replacement upload, destroys the NEW image and keeps the OLD', async () => {
    const cookie = await loginCookie();
    const doc = await seedMosque({ image: { url: 'https://cdn/old.jpg', publicId: 'OLD' } });
    vi.spyOn(MosqueModel.prototype, 'save').mockRejectedValueOnce(new Error('DB down'));

    const res = await buildMultipart(
      request(app).put(`/api/mosques/${doc.id}`).set('Cookie', cookie),
      baseFields(),
      { buffer: IMG_BUFFER, filename: 'new.jpg', contentType: 'image/jpeg' },
    );

    expect(res.status).toBe(500);
    expect(destroyMock).toHaveBeenCalledWith(NEW_IMAGE.publicId); // new rolled back
    expect(destroyMock).not.toHaveBeenCalledWith('OLD'); // old preserved
    const reloaded = await MosqueModel.findById(doc.id);
    expect(reloaded?.image?.publicId).toBe('OLD'); // DB unchanged
  });
});

// ─────────────────────────────────────────────────────────────
// Delete
// ─────────────────────────────────────────────────────────────
describe('DELETE /api/mosques/:id', () => {
  it('deletes the mosque document', async () => {
    const cookie = await loginCookie();
    const doc = await seedMosque();
    const res = await request(app).delete(`/api/mosques/${doc.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.success).toBe(true);
    expect(await MosqueModel.countDocuments()).toBe(0);
  });

  it('deletes the main Cloudinary image after the DB deletion', async () => {
    const cookie = await loginCookie();
    const doc = await seedMosque({ image: { url: 'https://cdn/x.jpg', publicId: 'IMG123' } });
    const res = await request(app).delete(`/api/mosques/${doc.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(destroyMock).toHaveBeenCalledWith('IMG123');
  });

  it('succeeds for a mosque without an image (no Cloudinary call)', async () => {
    const cookie = await loginCookie();
    const doc = await seedMosque();
    const res = await request(app).delete(`/api/mosques/${doc.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(destroyMock).not.toHaveBeenCalled();
  });

  it('does NOT recreate the DB document if the Cloudinary destroy fails', async () => {
    const cookie = await loginCookie();
    const doc = await seedMosque({ image: { url: 'https://cdn/x.jpg', publicId: 'IMG123' } });
    destroyMock.mockRejectedValueOnce(new Error('cloudinary down'));

    const res = await request(app).delete(`/api/mosques/${doc.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200); // best-effort cleanup; delete still succeeds
    expect(await MosqueModel.countDocuments()).toBe(0); // doc stays deleted
  });

  it('leaves Phase 5 delete behavior intact now that the Gallery model exists (Phase 6)', async () => {
    // Gallery is registered as of Phase 6; a mosque with no gallery still deletes
    // cleanly with only its own (absent) main image touched.
    expect(mongoose.models.Gallery).toBeDefined();
    const cookie = await loginCookie();
    const doc = await seedMosque({ image: { url: 'https://cdn/x.jpg', publicId: 'IMG123' } });
    const res = await request(app).delete(`/api/mosques/${doc.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(destroyMock).toHaveBeenCalledWith('IMG123');
    expect(await MosqueModel.countDocuments()).toBe(0);
  });

  it('returns 404 for a valid but nonexistent id', async () => {
    const cookie = await loginCookie();
    const id = new mongoose.Types.ObjectId().toString();
    const res = await request(app).delete(`/api/mosques/${id}`).set('Cookie', cookie);
    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed id', async () => {
    const cookie = await loginCookie();
    const res = await request(app).delete('/api/mosques/not-a-valid-id').set('Cookie', cookie);
    expect(res.status).toBe(400);
  });
});
