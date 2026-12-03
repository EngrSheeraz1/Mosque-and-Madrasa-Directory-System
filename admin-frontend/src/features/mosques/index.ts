/** Public API of the mosques feature (Phase 12 list/delete + Phase 13 CRUD). */
export { MosqueListPage } from './pages/MosqueListPage'
export { MosqueCreatePage } from './pages/MosqueCreatePage'
export { MosqueEditPage } from './pages/MosqueEditPage'
export { MosqueViewPage } from './pages/MosqueViewPage'

// Exposed so the gallery feature can read a mosque's details (name) and the
// mosque list (for the galleries hub) without deep-importing mosque internals
// (cross-feature access goes through this barrel).
export { useMosque } from './hooks/useMosque'
export { useMosquesAdmin } from './hooks/useMosquesAdmin'
export type { AdminMosque } from './types/mosque'
