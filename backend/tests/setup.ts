import { MongoMemoryServer } from 'mongodb-memory-server';

/**
 * Test harness for an isolated, in-memory MongoDB.
 *
 * Automated tests MUST use `mongodb-memory-server` — never the local Docker
 * database and never a real network service. Each suite that needs a database
 * starts its own throwaway server and stops it afterward.
 */
export interface MemoryMongo {
  uri: string;
  stop: () => Promise<void>;
}

export async function startMemoryMongo(): Promise<MemoryMongo> {
  const server = await MongoMemoryServer.create();
  return {
    uri: server.getUri(),
    stop: async () => {
      await server.stop();
    },
  };
}
