/**
 * Public API of the auth feature.
 *
 * `app/` and other features consume auth ONLY through this barrel — never by
 * deep-importing internal files (§3.4 dependency rules). Keep the surface small:
 * the router/app needs the login page, the guards, the init gate, the 401
 * bridge, and the `useAuth` hook; the store selectors are exposed for auth-aware
 * app composition.
 */
export { LoginPage } from './pages/LoginPage'
export { ProtectedRoute } from './components/ProtectedRoute'
export { AuthInitGate } from './components/AuthInitGate'
export { AuthBridge } from './components/AuthBridge'
export { useAuth } from './hooks/useAuth'
export { useAuthStore } from './store/auth.store'
export { GuestRoute } from './components/GuestRoute'
export type { Admin } from './types/auth'
