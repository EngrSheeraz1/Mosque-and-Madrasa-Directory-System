/**
 * Central route table for the public user app. Components link through these
 * constants so paths live in one place. `:id` segments are exposed as builder
 * functions where a concrete value is needed.
 */
export const ROUTES = {
  home: '/',
  mosques: '/mosques',
  mosqueDetails: (id: string) => `/mosques/${id}`,
  nearby: '/nearby',
} as const

/**
 * Route pattern strings for the router table (kept next to ROUTES so the two
 * never drift). `mosqueDetails` here is the pattern, not a concrete path.
 */
export const ROUTE_PATTERNS = {
  home: '/',
  mosques: '/mosques',
  mosqueDetails: '/mosques/:id',
  nearby: '/nearby',
  notFound: '*',
} as const
