import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app';
import { AdminModel } from '../src/models/admin.model';
import { MosqueModel } from '../src/models/mosque.model';
import { GalleryModel } from '../src/models/gallery.model';
import { seedAdmin } from '../scripts/seedAdmin';
import { startMemoryMongo, type MemoryMongo } from './setup';
import { makeTestEnv } from './testEnv';
import { destroyImage, uploadGalleryImage } from '../src/services/cloudinary.service';

// Cloudinary is fully mocked — NO real network calls in the suite. Both the
// gallery helper (uploadGalleryImage) and the main-image helper are stubbed.
vi.mock('../src/services/cloudinary.service', () => ({
  uploadImageBuffer: vi.fn(),
  uploadGalleryImage: vi.fn(),
  destroyImage: vi.fn(),
  MOSQUE_IMAGE_FOLDER: 'mosque-directory/mosques',
  GALLERY_IMAGE_FOLDER: 'mosque-directory/gallery',
}));

const uploadGalleryMock = vi.mocked(uploadGalleryImage);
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

// Deterministic, distinct uploaded image per call (call order === file order).
let uploadCounter = 0;
function galleryImageFor(n: number) {
  return { url: `https://cdn.example/gallery/g${n}.jpg`, publicId: `mosque-directory/gallery/g${n}` };
}

let mem: MemoryMongo;

beforeAll(async () => {
  mem = await startMemoryMongo();
  await mongoose.connect(mem.uri);
  await MosqueModel.init();
  await GalleryModel.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

beforeEach(async () => {
  await seedAdmin({ credentials: creds });
  uploadCounter = 0;
  uploadGalleryMock.mockReset();
  destroyMock.mockReset();
  uploadGalleryMock.mockImplementation(async () => galleryImageFor(uploadCounter++));
  destroyMock.mockResolvedValue(undefined);
});

afterEach(async () => {
  vi.restoreAllMocks(); // restore any prototype spies (e.g. save)
  await GalleryModel.deleteMany({});
  await MosqueModel.deleteMany({});
  await AdminModel.deleteMany({});
});

async function loginCookie(): Promise<string> {
  const res = await request(app)
    .post('/api/admin/login')
    .send({ email: creds.email, password: creds.password });
  return String(res.headers['set-cookie']?.[0] ?? '');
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

async function seedGallery(mosqueId: mongoose.Types.ObjectId | string, overrides: Record<string, unknown> = {}) {
  return GalleryModel.create({
    mosqueId,
    image: { url: 'https://cdn.example/seed.jpg', publicId: `seed-${Math.round(Math.random() * 1e9)}` },
    ...overrides,
  });
}

interface ImageAttach {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

function jpeg(name = 'photo.jpg'): ImageAttach {
  return { buffer: Buffer.from('fake-image-bytes'), filename: name, contentType: 'image/jpeg' };
}

function uploadGallery(opts: {
  cookie?: string;
  mosqueId?: string;
  captions?: string;
  images?: ImageAttach[];
}): request.Test {
  let req = request(app).post('/api/gallery');
  if (opts.cookie) req = req.set('Cookie', opts.cookie);
  if (opts.mosqueId !== undefined) req = req.field('mosqueId', opts.mosqueId);
  if (opts.captions !== undefined) req = req.field('captions', opts.captions);
  for (const img of opts.images ?? []) {
    req = req.attach('images', img.buffer, { filename: img.filename, contentType: img.contentType });
  }
  return req;
}

// ─────────────────────────────────────────────────────────────
// Gallery model
// ─────────────────────────────────────────────────────────────
describe('Gallery model', () => {
  it('requires mosqueId', () => {
    const err = new GalleryModel({
      image: { url: 'https://cdn/x.jpg', publicId: 'x' },
    }).validateSync();
    expect(err?.errors.mosqueId).toBeDefined();
  });

  it('requires image url and publicId', () => {
    const err = new GalleryModel({
      mosqueId: new mongoose.Types.ObjectId(),
      image: { url: 'https://cdn/x.jpg' },
    }).validateSync();
    expect(err?.errors['image.publicId']).toBeDefined();
  });

  it('trims the caption', async () => {
    const mosque = await seedMosque();
    const doc = await GalleryModel.create({
      mosqueId: mosque._id,
      image: { url: 'https://cdn/x.jpg', publicId: 'x' },
      caption: '   Beautiful courtyard   ',
    });
    expect(doc.caption).toBe('Beautiful courtyard');
  });

  it('enforces the caption maximum length', () => {
    const err = new GalleryModel({
      mosqueId: new mongoose.Types.ObjectId(),
      image: { url: 'https://cdn/x.jpg', publicId: 'x' },
      caption: 'a'.repeat(301),
    }).validateSync();
    expect(err?.errors.caption).toBeDefined();
  });

  it('indexes mosqueId', () => {
    const indexed = GalleryModel.schema.indexes().some(([def]) => 'mosqueId' in def);
    expect(indexed).toBe(true);
  });

  it('hides __v in serialized output', async () => {
    const mosque = await seedMosque();
    const doc = await GalleryModel.create({
      mosqueId: mosque._id,
      image: { url: 'https://cdn/x.jpg', publicId: 'x' },
    });
    expect((doc.toJSON() as Record<string, unknown>).__v).toBeUndefined();
  });
});

// ─────────────────────────────────────────────────────────────
// Public read — GET /api/mosques/:id/gallery
// ─────────────────────────────────────────────────────────────
describe('GET /api/mosques/:id/gallery (public)', () => {
  it('returns the gallery for an existing mosque', async () => {
    const mosque = await seedMosque();
    await seedGallery(mosque._id, { caption: 'one' });
    const res = await request(app).get(`/api/mosques/${mosque.id}/gallery`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].caption).toBe('one');
    expect(res.body.data[0].__v).toBeUndefined();
  });

  it('returns gallery records in deterministic (upload) order', async () => {
    const mosque = await seedMosque();
    // Insert sequentially so createdAt/_id increase with insertion order.
    await seedGallery(mosque._id, { caption: 'first' });
    await seedGallery(mosque._id, { caption: 'second' });
    await seedGallery(mosque._id, { caption: 'third' });

    const res = await request(app).get(`/api/mosques/${mosque.id}/gallery`);
    expect(res.status).toBe(200);
    expect(res.body.data.map((g: { caption?: string }) => g.caption)).toEqual([
      'first',
      'second',
      'third',
    ]);
  });

  it('returns an empty array for a mosque with no gallery', async () => {
    const mosque = await seedMosque();
    const res = await request(app).get(`/api/mosques/${mosque.id}/gallery`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('returns 400 for a malformed mosque id', async () => {
    const res = await request(app).get('/api/mosques/not-a-valid-id/gallery');
    expect(res.status).toBe(400);
  });

  it('returns 404 for a valid but nonexistent mosque (documented contract)', async () => {
    const id = new mongoose.Types.ObjectId().toString();
    const res = await request(app).get(`/api/mosques/${id}/gallery`);
    expect(res.status).toBe(404);
  });

  it('requires no authentication', async () => {
    const mosque = await seedMosque();
    await seedGallery(mosque._id);
    const res = await request(app).get(`/api/mosques/${mosque.id}/gallery`); // no cookie
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────
// Upload authentication — POST /api/gallery
// ─────────────────────────────────────────────────────────────
describe('POST /api/gallery authentication', () => {
  it('unauthenticated upload → 401', async () => {
    const mosque = await seedMosque();
    const res = await uploadGallery({ mosqueId: mosque.id, images: [jpeg()] });
    expect(res.status).toBe(401);
    expect(uploadGalleryMock).not.toHaveBeenCalled();
  });

  it('authenticated upload succeeds (201)', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({ cookie, mosqueId: mosque.id, images: [jpeg()] });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveLength(1);
  });
});

// ─────────────────────────────────────────────────────────────
// Upload validation
// ─────────────────────────────────────────────────────────────
describe('POST /api/gallery validation', () => {
  it('missing mosqueId → 400 (no Cloudinary call)', async () => {
    const cookie = await loginCookie();
    const res = await uploadGallery({ cookie, images: [jpeg()] });
    expect(res.status).toBe(400);
    expect(uploadGalleryMock).not.toHaveBeenCalled();
  });

  it('malformed mosqueId → 400', async () => {
    const cookie = await loginCookie();
    const res = await uploadGallery({ cookie, mosqueId: 'not-valid', images: [jpeg()] });
    expect(res.status).toBe(400);
    expect(uploadGalleryMock).not.toHaveBeenCalled();
  });

  it('nonexistent mosque → 404 BEFORE Cloudinary is called', async () => {
    const cookie = await loginCookie();
    const id = new mongoose.Types.ObjectId().toString();
    const res = await uploadGallery({ cookie, mosqueId: id, images: [jpeg()] });
    expect(res.status).toBe(404);
    expect(uploadGalleryMock).not.toHaveBeenCalled();
  });

  it('no images → 400 (no Cloudinary call)', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({ cookie, mosqueId: mosque.id });
    expect(res.status).toBe(400);
    expect(uploadGalleryMock).not.toHaveBeenCalled();
  });

  it('more than 10 images → 400', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const images = Array.from({ length: 11 }, (_, i) => jpeg(`p${i}.jpg`));
    const res = await uploadGallery({ cookie, mosqueId: mosque.id, images });
    expect(res.status).toBe(400);
  });

  it('oversized image (>5 MB) → 400', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const big: ImageAttach = {
      buffer: Buffer.alloc(6 * 1024 * 1024, 0),
      filename: 'big.jpg',
      contentType: 'image/jpeg',
    };
    const res = await uploadGallery({ cookie, mosqueId: mosque.id, images: [big] });
    expect(res.status).toBe(400);
  });

  it('invalid MIME/extension (SVG) → 400 (no Cloudinary call)', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const svg: ImageAttach = {
      buffer: Buffer.from('<svg/>'),
      filename: 'bad.svg',
      contentType: 'image/svg+xml',
    };
    const res = await uploadGallery({ cookie, mosqueId: mosque.id, images: [svg] });
    expect(res.status).toBe(400);
    expect(uploadGalleryMock).not.toHaveBeenCalled();
  });

  it('invalid captions JSON → 400', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      captions: 'not-json{',
      images: [jpeg()],
    });
    expect(res.status).toBe(400);
  });

  it('captions JSON that is not an array → 400', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      captions: JSON.stringify({ nope: true }),
      images: [jpeg()],
    });
    expect(res.status).toBe(400);
  });

  it('invalid caption value (non-string/non-null) → 400', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      captions: JSON.stringify([1, 2]),
      images: [jpeg('a.jpg'), jpeg('b.jpg')],
    });
    expect(res.status).toBe(400);
  });

  it('caption longer than the maximum → 400', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      captions: JSON.stringify(['a'.repeat(301)]),
      images: [jpeg()],
    });
    expect(res.status).toBe(400);
  });

  it('captions array longer than the number of files → 400', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      captions: JSON.stringify(['a', 'b']),
      images: [jpeg()],
    });
    expect(res.status).toBe(400);
  });

  it('accepts a captions array shorter than the files (missing → absent)', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      captions: JSON.stringify(['only-first']),
      images: [jpeg('a.jpg'), jpeg('b.jpg'), jpeg('c.jpg')],
    });
    expect(res.status).toBe(201);
    expect(res.body.data[0].caption).toBe('only-first');
    expect(res.body.data[1].caption).toBeUndefined();
    expect(res.body.data[2].caption).toBeUndefined();
  });

  it('treats null / empty-string captions as absent', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      captions: JSON.stringify(['', null]),
      images: [jpeg('a.jpg'), jpeg('b.jpg')],
    });
    expect(res.status).toBe(201);
    expect(res.body.data[0].caption).toBeUndefined();
    expect(res.body.data[1].caption).toBeUndefined();
  });
});

// ─────────────────────────────────────────────────────────────
// Upload success
// ─────────────────────────────────────────────────────────────
describe('POST /api/gallery success', () => {
  it('creates N gallery documents for N files', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      images: [jpeg('a.jpg'), jpeg('b.jpg'), jpeg('c.jpg')],
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveLength(3);
    expect(await GalleryModel.countDocuments({ mosqueId: mosque._id })).toBe(3);
    expect(uploadGalleryMock).toHaveBeenCalledTimes(3);
  });

  it('aligns captions to images by index', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      captions: JSON.stringify(['A', null, 'C']),
      images: [jpeg('a.jpg'), jpeg('b.jpg'), jpeg('c.jpg')],
    });
    expect(res.status).toBe(201);
    expect(res.body.data[0].caption).toBe('A');
    expect(res.body.data[1].caption).toBeUndefined();
    expect(res.body.data[2].caption).toBe('C');
  });

  it('persists the Cloudinary url + publicId and preserves file order', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      images: [jpeg('a.jpg'), jpeg('b.jpg')],
    });
    expect(res.status).toBe(201);
    expect(res.body.data[0].image).toEqual(galleryImageFor(0));
    expect(res.body.data[1].image).toEqual(galleryImageFor(1));
    expect(res.body.data[0].mosqueId).toBe(mosque.id);
  });
});

// ─────────────────────────────────────────────────────────────
// Batch rollback (failure-safe, all-or-nothing)
// ─────────────────────────────────────────────────────────────
describe('POST /api/gallery rollback', () => {
  it('a failed later upload destroys the earlier uploads and creates no docs', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    uploadGalleryMock.mockReset();
    uploadGalleryMock
      .mockResolvedValueOnce(galleryImageFor(0))
      .mockRejectedValueOnce(new Error('cloudinary down'));

    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      images: [jpeg('a.jpg'), jpeg('b.jpg')],
    });

    expect(res.status).toBe(500);
    expect(destroyMock).toHaveBeenCalledWith(galleryImageFor(0).publicId);
    expect(await GalleryModel.countDocuments()).toBe(0);
  });

  it('a DB failure after all uploads destroys every uploaded image', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    vi.spyOn(GalleryModel.prototype, 'save').mockRejectedValue(new Error('DB down'));

    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      images: [jpeg('a.jpg'), jpeg('b.jpg'), jpeg('c.jpg')],
    });

    expect(res.status).toBe(500);
    expect(destroyMock).toHaveBeenCalledWith(galleryImageFor(0).publicId);
    expect(destroyMock).toHaveBeenCalledWith(galleryImageFor(1).publicId);
    expect(destroyMock).toHaveBeenCalledWith(galleryImageFor(2).publicId);
    expect(await GalleryModel.countDocuments()).toBe(0);
  });

  it('compensates a partial DB insert by removing the inserted docs', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();

    const realSave = GalleryModel.prototype.save;
    let saveCount = 0;
    const patchedSave = function (this: InstanceType<typeof GalleryModel>) {
      saveCount += 1;
      if (saveCount === 2) return Promise.reject(new Error('DB down on 2nd insert'));
      return realSave.call(this);
    } as typeof GalleryModel.prototype.save;
    vi.spyOn(GalleryModel.prototype, 'save').mockImplementation(patchedSave);

    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      images: [jpeg('a.jpg'), jpeg('b.jpg'), jpeg('c.jpg')],
    });

    expect(res.status).toBe(500);
    // The one doc that DID insert must be compensated away.
    expect(await GalleryModel.countDocuments()).toBe(0);
    // Every uploaded image from this request is destroyed.
    expect(destroyMock).toHaveBeenCalledWith(galleryImageFor(0).publicId);
    expect(destroyMock).toHaveBeenCalledWith(galleryImageFor(1).publicId);
    expect(destroyMock).toHaveBeenCalledWith(galleryImageFor(2).publicId);
  });

  it('never touches gallery records/assets that existed before the request', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const pre = await GalleryModel.create({
      mosqueId: mosque._id,
      image: { url: 'https://cdn/pre.jpg', publicId: 'PRE-EXISTING' },
      caption: 'pre',
    });

    uploadGalleryMock.mockReset();
    uploadGalleryMock
      .mockResolvedValueOnce(galleryImageFor(0))
      .mockRejectedValueOnce(new Error('cloudinary down'));

    const res = await uploadGallery({
      cookie,
      mosqueId: mosque.id,
      images: [jpeg('a.jpg'), jpeg('b.jpg')],
    });

    expect(res.status).toBe(500);
    expect(destroyMock).toHaveBeenCalledWith(galleryImageFor(0).publicId);
    expect(destroyMock).not.toHaveBeenCalledWith('PRE-EXISTING');
    expect(await GalleryModel.findById(pre.id)).not.toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────
// Delete — DELETE /api/gallery/:id
// ─────────────────────────────────────────────────────────────
describe('DELETE /api/gallery/:id', () => {
  it('unauthenticated delete → 401', async () => {
    const mosque = await seedMosque();
    const doc = await seedGallery(mosque._id);
    const res = await request(app).delete(`/api/gallery/${doc.id}`);
    expect(res.status).toBe(401);
  });

  it('malformed id → 400', async () => {
    const cookie = await loginCookie();
    const res = await request(app).delete('/api/gallery/not-a-valid-id').set('Cookie', cookie);
    expect(res.status).toBe(400);
  });

  it('valid but missing id → 404', async () => {
    const cookie = await loginCookie();
    const id = new mongoose.Types.ObjectId().toString();
    const res = await request(app).delete(`/api/gallery/${id}`).set('Cookie', cookie);
    expect(res.status).toBe(404);
  });

  it('removes the DB document and returns { success: true }', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const doc = await seedGallery(mosque._id);
    const res = await request(app).delete(`/api/gallery/${doc.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.success).toBe(true);
    expect(await GalleryModel.findById(doc.id)).toBeNull();
  });

  it('destroys the correct Cloudinary publicId', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const doc = await seedGallery(mosque._id, {
      image: { url: 'https://cdn/x.jpg', publicId: 'GAL-DELETE-ME' },
    });
    const res = await request(app).delete(`/api/gallery/${doc.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(destroyMock).toHaveBeenCalledWith('GAL-DELETE-ME');
  });

  it('does NOT restore the DB document when the Cloudinary destroy fails', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const doc = await seedGallery(mosque._id, {
      image: { url: 'https://cdn/x.jpg', publicId: 'GAL1' },
    });
    destroyMock.mockRejectedValueOnce(new Error('cloudinary down'));
    const res = await request(app).delete(`/api/gallery/${doc.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(await GalleryModel.findById(doc.id)).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────
// Mosque-delete gallery cascade
// ─────────────────────────────────────────────────────────────
describe('mosque delete cascade', () => {
  it('removes all gallery documents for the deleted mosque', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    await seedGallery(mosque._id, { image: { url: 'u1', publicId: 'G1' } });
    await seedGallery(mosque._id, { image: { url: 'u2', publicId: 'G2' } });

    const res = await request(app).delete(`/api/mosques/${mosque.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(await GalleryModel.countDocuments({ mosqueId: mosque._id })).toBe(0);
  });

  it('destroys every gallery Cloudinary publicId and the main image', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque({ image: { url: 'https://cdn/main.jpg', publicId: 'MAIN' } });
    await seedGallery(mosque._id, { image: { url: 'u1', publicId: 'G1' } });
    await seedGallery(mosque._id, { image: { url: 'u2', publicId: 'G2' } });

    const res = await request(app).delete(`/api/mosques/${mosque.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(destroyMock).toHaveBeenCalledWith('MAIN');
    expect(destroyMock).toHaveBeenCalledWith('G1');
    expect(destroyMock).toHaveBeenCalledWith('G2');
  });

  it('deletes a mosque that has no gallery successfully', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque();
    const res = await request(app).delete(`/api/mosques/${mosque.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(await MosqueModel.countDocuments()).toBe(0);
  });

  it('does not restore DB docs when a gallery Cloudinary destroy fails', async () => {
    const cookie = await loginCookie();
    const mosque = await seedMosque({ image: { url: 'https://cdn/main.jpg', publicId: 'MAIN' } });
    await seedGallery(mosque._id, { image: { url: 'u1', publicId: 'G1' } });
    destroyMock.mockRejectedValue(new Error('cloudinary down'));

    const res = await request(app).delete(`/api/mosques/${mosque.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(await MosqueModel.countDocuments()).toBe(0);
    expect(await GalleryModel.countDocuments({ mosqueId: mosque._id })).toBe(0);
  });

  it('leaves other mosques\' gallery untouched (Phase 5 delete still correct)', async () => {
    const cookie = await loginCookie();
    const mosqueA = await seedMosque({ image: { url: 'https://cdn/a.jpg', publicId: 'A-MAIN' } });
    const mosqueB = await seedMosque();
    await seedGallery(mosqueA._id, { image: { url: 'ua', publicId: 'A-G1' } });
    const bGallery = await seedGallery(mosqueB._id, { image: { url: 'ub', publicId: 'B-G1' } });

    const res = await request(app).delete(`/api/mosques/${mosqueA.id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(destroyMock).toHaveBeenCalledWith('A-MAIN');
    expect(destroyMock).toHaveBeenCalledWith('A-G1');
    expect(destroyMock).not.toHaveBeenCalledWith('B-G1');
    expect(await GalleryModel.findById(bGallery.id)).not.toBeNull();
  });
});
