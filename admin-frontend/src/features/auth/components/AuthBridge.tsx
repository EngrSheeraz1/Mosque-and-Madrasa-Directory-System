import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { setUnauthorizedHandler } from '../../../shared/lib/axios'
import { ROUTES } from '../../../shared/constants/routes'
import { useAuthStore } from '../store/auth.store'

/**
 * App-level bridge that connects the shared Axios 401 interceptor to auth
 * behavior without `shared` depending on `features`. Registers a handler that
 * clears the session and redirects to /login (via the router, so it is a single
 * SPA navigation — no full reload, no loop). Renders nothing.
 */
export function AuthBridge() {
  const navigate = useNavigate()
  const clearSession = useAuthStore((s) => s.logout)

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession()
      navigate(ROUTES.login, { replace: true })
    })
    return () => setUnauthorizedHandler(null)
  }, [navigate, clearSession])

  return null
}
