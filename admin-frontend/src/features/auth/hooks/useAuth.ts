import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '../../../shared/constants/routes'
import * as authApi from '../api/auth.api'
import { useAuthStore } from '../store/auth.store'

/**
 * Auth actions + state for components. Login/logout are TanStack Query mutations
 * (server state); the resulting session flag lives in the Zustand auth store.
 */
export function useAuth() {
  const navigate = useNavigate()
  const admin = useAuthStore((s) => s.admin)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const authChecked = useAuthStore((s) => s.authChecked)
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated)
  const clearSession = useAuthStore((s) => s.logout)

  const login = useMutation({
    mutationFn: authApi.login,
    onSuccess: (loggedInAdmin) => {
      setAuthenticated(loggedInAdmin)
      // Land on the protected dashboard placeholder.
      navigate(ROUTES.dashboard, { replace: true })
    },
    // A bad-credentials 401 is surfaced inline via `login.isError`; it must not
    // touch the global redirect logic (the interceptor already ignores /login).
  })

  const logout = useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      clearSession()
      navigate(ROUTES.login, { replace: true })
    },
    onError: () => {
      // Even if the logout call fails, drop the client session and leave.
      clearSession()
      navigate(ROUTES.login, { replace: true })
    },
  })

  return { admin, isAuthenticated, authChecked, login, logout }
}
