/** Central route table for the admin panel. */
export const ROUTES = {
  login: '/login',
  dashboard: '/',
  mosques: '/mosques',
  /** Galleries hub: pick a mosque to manage its per-mosque gallery. */
  gallery: '/gallery',
  mosqueNew: '/mosques/new',
  /** Read-only detail view for a single mosque. */
  mosqueView: (id: string) => `/mosques/${id}`,
  /** Edit form for a single mosque. */
  mosqueEdit: (id: string) => `/mosques/${id}/edit`,
  /** Gallery management for a single mosque. */
  mosqueGallery: (id: string) => `/mosques/${id}/gallery`,
} as const

/** Root keys for TanStack Query cache entries (server state lives in Query). */
export const QUERY_KEYS = {
  authMe: ['auth', 'me'] as const,
}
