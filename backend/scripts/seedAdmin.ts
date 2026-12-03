import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { loadEnv, parseAdminSeedEnv, type AdminSeedCredentials } from '../src/config/env';
import { AdminModel, PRIMARY_ADMIN_KEY } from '../src/models/admin.model';

/**
 * Single-admin seed — the ONLY mechanism that creates an admin (there is no
 * registration route).
 *
 * Singleton guarantee: the `singletonKey` unique index means AT MOST ONE admin
 * can exist at the database level. The seed therefore relies on the DB, not on
 * a check-then-write, to stay race-safe:
 *  - Normal run, no admin  → create the singleton admin.
 *  - Normal run, admin set → skip (changing ADMIN_EMAIL never creates a second).
 *  - Concurrent runs       → only one create wins; the other hits a duplicate-key
 *                            error and is reported as `skipped`, never a crash.
 *  - `--force`             → update the single existing admin in place.
 *  - More than one admin   → fail loudly with a data-integrity error.
 *
 * Passwords are hashed with bcryptjs at cost 12.
 */

const BCRYPT_COST = 12;

export type SeedAction = 'created' | 'updated' | 'skipped';

export interface SeedResult {
  action: SeedAction;
  adminId?: string;
  count: number;
}

export interface SeedOptions {
  force?: boolean;
  /** Defaults to credentials read + validated from process.env. */
  credentials?: AdminSeedCredentials;
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

/**
 * One-time migration: assign the singleton key to any legacy admin created
 * before the field existed. Uses the native collection to bypass Mongoose
 * immutability. Safe/no-op when every admin already has the key.
 */
async function backfillSingletonKey(): Promise<void> {
  await AdminModel.collection.updateMany(
    { $or: [{ singletonKey: { $exists: false } }, { singletonKey: null }] },
    { $set: { singletonKey: PRIMARY_ADMIN_KEY } },
  );
}

export async function seedAdmin(options: SeedOptions = {}): Promise<SeedResult> {
  const creds = options.credentials ?? parseAdminSeedEnv(process.env);
  const force = options.force ?? false;

  const count = await AdminModel.countDocuments();

  // Data-integrity guard: more than one admin must never exist. Fail loudly
  // rather than silently choosing one.
  if (count > 1) {
    throw new Error(
      `Data integrity error: found ${count} admin documents but expected at most one. ` +
        'Manual investigation is required (the database contains multiple admins).',
    );
  }

  // Ensure the unique indexes (incl. singletonKey) exist BEFORE any insert, so
  // the concurrent-seed race is caught by the database, then migrate any legacy
  // admin that predates the singleton field.
  await AdminModel.init();
  await backfillSingletonKey();

  if (count === 1) {
    // Load with singletonKey so full-document validation passes on save().
    const existing = await AdminModel.findOne().select('+singletonKey');

    if (!force || existing === null) {
      return { action: 'skipped', adminId: existing?.id, count };
    }

    // --force: update the single existing admin in place (never a second doc).
    existing.name = creds.name;
    existing.email = creds.email;
    existing.passwordHash = await bcrypt.hash(creds.password, BCRYPT_COST);
    await existing.save();

    return { action: 'updated', adminId: existing.id, count: await AdminModel.countDocuments() };
  }

  // count === 0 → create. The unique singletonKey index guards against a
  // concurrent seed that also observed count === 0.
  const passwordHash = await bcrypt.hash(creds.password, BCRYPT_COST);
  try {
    const created = await AdminModel.create({
      name: creds.name,
      email: creds.email,
      passwordHash,
      singletonKey: PRIMARY_ADMIN_KEY,
    });
    return { action: 'created', adminId: created.id, count: await AdminModel.countDocuments() };
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      // A concurrent seed won the race — treat as already-existing/skipped.
      const existing = await AdminModel.findOne();
      return { action: 'skipped', adminId: existing?.id, count: await AdminModel.countDocuments() };
    }
    throw err;
  }
}

async function main(): Promise<void> {
  const env = loadEnv();
  const force = process.argv.includes('--force');

  // Validate seed credentials up-front (clear error before touching the DB).
  const credentials = parseAdminSeedEnv(process.env);

  await connectDatabase(env.MONGODB_URI);
  try {
    const result = await seedAdmin({ force, credentials });
    const idNote = result.adminId ? ` (id=${result.adminId})` : '';
    // eslint-disable-next-line no-console
    console.log(`[seed] ${result.action}; admin count = ${result.count}${idNote}`);
  } finally {
    await disconnectDatabase();
  }
}

// Run only when executed directly (e.g. `tsx scripts/seedAdmin.ts`), not on import.
if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      // eslint-disable-next-line no-console
      console.error(`[seed] failed: ${message}`);
      process.exit(1);
    });
}
