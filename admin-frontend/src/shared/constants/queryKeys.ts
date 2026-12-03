/**
 * Centralized, stable TanStack Query keys for admin server state.
 *
 * Keeping keys here (in `shared`) lets both the dashboard and mosques features
 * reference the same identities without importing each other — e.g. the delete
 * mutation (mosques) invalidates the dashboard stats key. Never scatter raw
 * key arrays across feature files.
 */

/** Parameters that identify a mosque list cache entry (limit is constant). */
export interface MosqueListKeyParams {
  page: number
  q?: string
  city?: string
  area?: string
}

export const adminQueryKeys = {
  stats: ['admin', 'stats'] as const,
}

export const adminMosqueQueryKeys = {
  /** Root for every mosque query variant — used for broad invalidation. */
  all: ['mosques'] as const,
  list: (params: MosqueListKeyParams) =>
    ['mosques', 'list', params] as const,
  /** A single mosque's detail entry (view/edit), keyed by id. */
  detail: (id: string) => ['mosques', 'detail', id] as const,
}

export const adminGalleryQueryKeys = {
  /** Root for every gallery query variant. */
  all: ['gallery'] as const,
  /** A single mosque's gallery, keyed by mosque id. */
  byMosque: (mosqueId: string) => ['gallery', mosqueId] as const,
}
