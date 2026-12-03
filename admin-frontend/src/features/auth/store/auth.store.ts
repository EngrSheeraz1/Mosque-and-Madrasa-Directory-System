import { create } from 'zustand'
import type { Admin } from '../types/auth'

/**
 * Global admin-auth state — the ONLY thing Zustand holds in this app.
 *
 * It deliberately stores just `{ admin, isAuthenticated, authChecked }`. Mosque,
 * gallery, and dashboard-stats data are server state and belong to TanStack
 * Query, never here (§7 / §10.1 of PLAN.md).
 */
interface AuthState {
  admin: Admin | null
  isAuthenticated: boolean
  /** Has the one-time `GET /me` session probe resolved yet? Gates redirects. */
  authChecked: boolean

  /** Session confirmed (login success or `/me` 200). Marks init complete. */
  setAuthenticated: (admin: Admin) => void
  /** Init resolved with no session (`/me` 401). Checked, but not logged in. */
  setUnauthenticated: () => void
  /** User logged out. Clears the session but keeps `authChecked` true. */
  logout: () => void
  /** Restore the pristine pre-initialization state (primarily for tests). */
  reset: () => void
}

const initialState = {
  admin: null,
  isAuthenticated: false,
  authChecked: false,
} as const

export const useAuthStore = create<AuthState>((set) => ({
  ...initialState,
  setAuthenticated: (admin) =>
    set({ admin, isAuthenticated: true, authChecked: true }),
  setUnauthenticated: () =>
    set({ admin: null, isAuthenticated: false, authChecked: true }),
  logout: () => set({ admin: null, isAuthenticated: false, authChecked: true }),
  reset: () => set({ ...initialState }),
}))
