import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import type { Env } from './config/env';
import { healthRouter } from './routes/health.routes';
import { createAuthRouter } from './routes/auth.routes';
import { createStatsRouter } from './routes/stats.routes';
import { createMosqueRouter } from './routes/mosque.routes';
import { createGalleryRouter } from './routes/gallery.routes';
import { notFound } from './middleware/notFound';
import { errorHandler } from './middleware/errorHandler';
import { AppError } from './utils/AppError';

/**
 * Build the Express application from an injected, validated env config.
 *
 * Kept separate from `server.ts` (which opens the port and connects the DB) so
 * Supertest can import and exercise the app without a listening server.
 */
export function createApp(env: Env): Express {
  const app = express();

  // Security headers.
  app.use(helmet());

  // CORS restricted to the exact allowed frontend origins, with credentials.
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    }),
  );

  // Request logging (development only).
  if (env.isDevelopment) {
    app.use(morgan('dev'));
  }

  // Body parsing with a reasonable size limit.
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Cookies (auth cookie handling arrives in Phase 2).
  app.use(cookieParser());

  // Strip keys containing `$`/`.` to mitigate NoSQL injection.
  app.use(mongoSanitize());

  // Feature routes are mounted under /api.
  const api = express.Router();

  // General API rate limiting (defense-in-depth). Sized generously so normal
  // browsing — listing, search, nearby, details, gallery — is never throttled;
  // only abusive bursts hit the limit. Login has its own stricter limiter on
  // top (auth.routes). Kept effectively unlimited under test so the suite is
  // never throttled, and 429s use the standard { message } error envelope.
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: env.isTest ? 100_000 : 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    validate: false,
    handler: (_req, _res, next) => {
      next(new AppError('Too many requests. Please slow down and try again shortly.', 429));
    },
  });
  api.use(apiLimiter);

  api.use('/health', healthRouter);
  api.use('/admin', createAuthRouter(env));
  api.use('/admin/stats', createStatsRouter(env));
  api.use('/mosques', createMosqueRouter(env));
  api.use('/gallery', createGalleryRouter(env));
  app.use('/api', api);

  // Unmatched route → 404, then centralized error handling.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
