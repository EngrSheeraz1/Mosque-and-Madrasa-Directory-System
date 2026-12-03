import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['tests/**/*.test.ts'],
    // mongodb-memory-server may download a MongoDB binary on first run, and
    // spinning it up per suite can take a while — keep hook timeouts generous.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
