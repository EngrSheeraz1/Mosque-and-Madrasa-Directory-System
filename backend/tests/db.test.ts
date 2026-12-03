import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { startMemoryMongo, type MemoryMongo } from './setup';

describe('database connection (mongodb-memory-server)', () => {
  let mem: MemoryMongo;

  beforeAll(async () => {
    mem = await startMemoryMongo();
  });

  afterAll(async () => {
    await disconnectDatabase();
    await mem.stop();
  });

  it('starts an in-memory MongoDB and lets Mongoose connect', async () => {
    await connectDatabase(mem.uri);
    // readyState 1 === connected
    expect(mongoose.connection.readyState).toBe(1);
  });
});
