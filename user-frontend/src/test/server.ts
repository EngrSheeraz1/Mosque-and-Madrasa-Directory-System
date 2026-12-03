import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

/**
 * Safe default handlers so pages that fetch on mount (Home latest list, details
 * gallery, etc.) never hit `onUnhandledRequest: 'error'`. They return empty /
 * not-found baselines; individual tests override with `server.use(...)` to
 * supply real fixtures. All handlers mirror the frozen backend envelopes.
 */
export const handlers = [
  // Must precede `/mosques/:id` so `nearby` isn't matched as an id.
  http.get('*/api/mosques/nearby', () => HttpResponse.json({ data: [] })),
  http.get('*/api/mosques/:id/gallery', () => HttpResponse.json({ data: [] })),
  http.get('*/api/mosques/:id', () =>
    HttpResponse.json({ message: 'Mosque not found' }, { status: 404 }),
  ),
  http.get('*/api/mosques', () =>
    HttpResponse.json({
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
    }),
  ),
]

/** Shared MSW server used by the Vitest setup file. */
export const server = setupServer(...handlers)
