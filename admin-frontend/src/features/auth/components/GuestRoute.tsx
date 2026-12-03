import { Navigate, Outlet } from 'react-router-dom'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ROUTES } from '../../../shared/constants/routes'
import { useAuthStore } from '../store/auth.store'

/**
 * Guard for guest-only routes (i.e. /login).
 *
 *   - authChecked === false -> loading; NEVER redirect before the session probe
 *     resolves (mirrors ProtectedRoute; avoids acting on a not-yet-known state).
 *   - checked + authenticated -> send to the dashboard (already logged in).
 *   - checked + unauthenticated -> render the login page.
 *
 * In the running app AuthInitGate already blocks routes until `authChecked`, so
 * the loading branch is defensive for isolated renders/tests.
 */
export function GuestRoute() {
  const authChecked = useAuthStore((s) => s.authChecked)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  if (!authChecked) {
    return <LoadingSpinner fullScreen label="Loading…" />
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.dashboard} replace />
  }

  return <Outlet />
}
