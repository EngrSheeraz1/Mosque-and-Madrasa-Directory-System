import { Navigate, Outlet } from 'react-router-dom'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ROUTES } from '../../../shared/constants/routes'
import { useAuthStore } from '../store/auth.store'

/**
 * Initialization-aware route guard.
 *
 *   - authChecked === false -> render loading, NEVER redirect (avoids a
 *     login-page flash and a redirect loop before `/me` resolves).
 *   - checked + unauthenticated -> redirect to /login.
 *   - checked + authenticated  -> render the protected content.
 */
export function ProtectedRoute() {
  const authChecked = useAuthStore((s) => s.authChecked)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  if (!authChecked) {
    return <LoadingSpinner fullScreen label="Loading…" />
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.login} replace />
  }

  return <Outlet />
}
