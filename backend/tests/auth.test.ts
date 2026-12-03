import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app';
import { type Env } from '../src/config/env';
import { AdminModel, PRIMARY_ADMIN_KEY } from '../src/models/admin.model';
import { seedAdmin } from '../scripts/seedAdmin';
import { startMemoryMongo, type MemoryMongo } from './setup';
import { makeTestEnv } from './testEnv';

const env: Env = makeTestEnv();

const app = createApp(env);

// Mixed-case email on purpose — the model must normalize it to lowercase.
const creds = { name: 'Site Admin', email: 'Admin@Example.com', password: 'SuperSecret123' };
const normalizedEmail = 'admin@example.com';

let mem: MemoryMongo;

beforeAll(async () => {
  mem = await startMemoryMongo();
  await mongoose.connect(mem.uri);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

afterEach(async () => {
  await AdminModel.deleteMany({});
});

describe('seedAdmin — single-admin invariant', () => {
  it('first run creates exactly one admin', async () => {
    const result = await seedAdmin({ credentials: creds });

    expect(result.action).toBe('created');
    expect(await AdminModel.countDocuments()).toBe(1);
  });

  it('second normal run does not create another admin', async () => {
    await seedAdmin({ credentials: creds });
    const result = await seedAdmin({ credentials: creds });

    expect(result.action).toBe('skipped');
    expect(await AdminModel.countDocuments()).toBe(1);
  });

  it('changing ADMIN_EMAIL and rerunning normally keeps count at one', async () => {
    await seedAdmin({ credentials: creds });
    const result = await seedAdmin({
      credentials: { ...creds, email: 'someone-else@example.com' },
    });

    expect(result.action).toBe('skipped');
    expect(await AdminModel.countDocuments()).toBe(1);
    const admin = await AdminModel.findOne();
    expect(admin?.email).toBe(normalizedEmail); // original preserved, no second admin
  });

  it('--force updates the existing admin in place and keeps count at one', async () => {
    const first = await seedAdmin({ credentials: creds });
    const forced = await seedAdmin({
      force: true,
      credentials: { name: 'Replaced Admin', email: 'new-admin@example.com', password: 'BrandNewPass123' },
    });

    expect(forced.action).toBe('updated');
    expect(await AdminModel.countDocuments()).toBe(1);
    expect(forced.adminId).toBe(first.adminId); // same document, updated in place

    const admin = await AdminModel.findOne();
    expect(admin?.email).toBe('new-admin@example.com');
    expect(admin?.name).toBe('Replaced Admin');
  });

  it('never persists the plaintext password (stores a bcrypt hash)', async () => {
    await seedAdmin({ credentials: creds });
    const admin = await AdminModel.findOne().select('+passwordHash');

    expect(admin?.passwordHash).toBeDefined();
    expect(admin?.passwordHash).not.toBe(creds.password);
    expect(admin?.passwordHash).toMatch(/^\$2[aby]\$/); // bcrypt hash prefix
  });
});

describe('seedAdmin — singleton constraint (concurrency & integrity)', () => {
  beforeAll(async () => {
    // Guarantee the unique singletonKey index exists before the race test runs.
    await AdminModel.init();
  });

  it('two concurrent seeds with DIFFERENT emails leave exactly one admin', async () => {
    const [a, b] = await Promise.all([
      seedAdmin({ credentials: { name: 'Admin A', email: 'a-admin@example.com', password: 'PasswordAaa1' } }),
      seedAdmin({ credentials: { name: 'Admin B', email: 'b-admin@example.com', password: 'PasswordBbb1' } }),
    ]);

    expect(await AdminModel.countDocuments()).toBe(1);
    // Exactly one create won the race; the other was safely reported as skipped.
    expect([a.action, b.action].sort()).toEqual(['created', 'skipped']);
  });

  it('the stored admin carries the constant singleton key', async () => {
    await seedAdmin({ credentials: creds });
    const admin = await AdminModel.findOne().select('+singletonKey');
    expect((admin as unknown as { singletonKey?: string })?.singletonKey).toBe(PRIMARY_ADMIN_KEY);
  });

  it('fails loudly with a data-integrity error when more than one admin exists', async () => {
    // Simulate a corrupted DB: insert two admins directly (native driver bypasses
    // the schema), using distinct singleton keys so both rows coexist.
    const now = new Date();
    await AdminModel.collection.insertMany([
      { name: 'One', email: 'one@example.com', passwordHash: 'x', singletonKey: PRIMARY_ADMIN_KEY, createdAt: now, updatedAt: now },
      { name: 'Two', email: 'two@example.com', passwordHash: 'y', singletonKey: 'legacy-orphan', createdAt: now, updatedAt: now },
    ]);

    expect(await AdminModel.countDocuments()).toBe(2);
    await expect(seedAdmin({ credentials: creds })).rejects.toThrow(/integrity/i);
  });
});

describe('POST /api/admin/login', () => {
  beforeEach(async () => {
    await seedAdmin({ credentials: creds });
  });

  it('valid login returns 200, sets an HTTP-only cookie, and omits passwordHash', async () => {
    const res = await request(app)
      .post('/api/admin/login')
      .send({ email: creds.email, password: creds.password });

    expect(res.status).toBe(200);

    const setCookie = String(res.headers['set-cookie'] ?? '');
    expect(setCookie).toMatch(/admin_token=/);
    expect(setCookie).toMatch(/HttpOnly/i);

    expect(res.body.data.email).toBe(normalizedEmail);
    expect(res.body.data.name).toBe(creds.name);
    expect(res.body.data.passwordHash).toBeUndefined();
    expect(res.body.data.singletonKey).toBeUndefined();
  });

  it('wrong password returns a generic 401', async () => {
    const res = await request(app)
      .post('/api/admin/login')
      .send({ email: creds.email, password: 'WrongPassword999' });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  it('unknown email returns the SAME generic 401 (no user enumeration)', async () => {
    const res = await request(app)
      .post('/api/admin/login')
      .send({ email: 'does-not-exist@example.com', password: 'AnyPassword123' });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  it('malformed input returns 400 (validation), not 401', async () => {
    const res = await request(app)
      .post('/api/admin/login')
      .send({ email: 'not-an-email', password: '' });

    expect(res.status).toBe(400);
  });
});

describe('GET /api/admin/me + logout (protected probe)', () => {
  beforeEach(async () => {
    await seedAdmin({ credentials: creds });
  });

  async function loginCookie(): Promise<string> {
    const res = await request(app)
      .post('/api/admin/login')
      .send({ email: creds.email, password: creds.password });
    return String(res.headers['set-cookie']?.[0] ?? '');
  }

  it('returns 200 and the admin (without passwordHash) with a valid cookie', async () => {
    const cookie = await loginCookie();
    const res = await request(app).get('/api/admin/me').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(normalizedEmail);
    expect(res.body.data.passwordHash).toBeUndefined();
    expect(res.body.data.singletonKey).toBeUndefined();
  });

  it('returns 401 without a cookie (protected route rejects unauthenticated)', async () => {
    const res = await request(app).get('/api/admin/me');
    expect(res.status).toBe(401);
  });

  it('returns 401 for an invalid/tampered token', async () => {
    const res = await request(app)
      .get('/api/admin/me')
      .set('Cookie', ['admin_token=this.is.not.a.valid.jwt']);
    expect(res.status).toBe(401);
  });

  it('returns 401 for an expired token', async () => {
    const admin = await AdminModel.findOne();
    const expired = jwt.sign({ sub: String(admin?.id) }, env.JWT_SECRET, { expiresIn: -10 });
    const res = await request(app).get('/api/admin/me').set('Cookie', [`admin_token=${expired}`]);
    expect(res.status).toBe(401);
  });

  it('logout clears the cookie; a browser-style session is then unauthenticated', async () => {
    const agent = request.agent(app);
    await agent.post('/api/admin/login').send({ email: creds.email, password: creds.password });

    const me1 = await agent.get('/api/admin/me');
    expect(me1.status).toBe(200);

    const logout = await agent.post('/api/admin/logout');
    expect(logout.status).toBe(200);
    expect(String(logout.headers['set-cookie'] ?? '')).toMatch(/admin_token=;|admin_token=;/);

    const me2 = await agent.get('/api/admin/me');
    expect(me2.status).toBe(401);
  });
});

describe('no registration route exists', () => {
  it('POST /api/admin/register and /signup are 404 (no self-service admin creation)', async () => {
    for (const path of ['/api/admin/register', '/api/admin/signup', '/api/admin/admins']) {
      const res = await request(app).post(path).send({});
      expect(res.status).toBe(404);
    }
  });
});
