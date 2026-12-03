import { createApp } from './app';
import { configureCloudinary } from './config/cloudinary';
import { connectDatabase } from './config/db';
import { loadEnv } from './config/env';

/**
 * Server entrypoint: validate env → connect to MongoDB → start listening.
 * `app.ts` stays free of side effects so it can be imported by tests.
 */
async function bootstrap(): Promise<void> {
  const env = loadEnv();

  configureCloudinary(env);

  await connectDatabase(env.MONGODB_URI);

  const app = createApp(env);

  app.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`[server] listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}

bootstrap().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  // eslint-disable-next-line no-console
  console.error(`[server] failed to start: ${message}`);
  process.exit(1);
});
