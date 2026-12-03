// Public API of the `mosques` feature. The router and other layers import the
// pages ONLY from here (PLAN.md §3.4). Data hooks, api, and components are
// added to this surface in Phase 9.
export { HomePage } from './pages/HomePage'
export { AllMosquesPage } from './pages/AllMosquesPage'
export { MosqueDetailsPage } from './pages/MosqueDetailsPage'
// Public entity type — other features (e.g. `nearby`) reuse this instead of
// redefining a conflicting Mosque contract (PLAN.md §3.4).
export type { Mosque } from './types/mosque'
