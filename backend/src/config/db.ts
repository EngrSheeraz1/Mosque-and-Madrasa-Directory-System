import mongoose from 'mongoose';

/**
 * MongoDB connection helper (Mongoose).
 *
 * Phase 1 scope: connect only. No models, collections, indexes, or seeds are
 * defined here. The real development target is the already-running local
 * Docker MongoDB; automated tests pass a `mongodb-memory-server` URI instead.
 */
export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);

  try {
    const connection = await mongoose.connect(uri);
    // eslint-disable-next-line no-console
    console.log(
      `[db] MongoDB connected → host=${connection.connection.host} db=${connection.connection.name}`,
    );
    return connection;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // eslint-disable-next-line no-console
    console.error(`[db] MongoDB connection failed: ${message}`);
    // Re-throw so the caller (server bootstrap) can fail fast.
    throw error;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
