import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { QUERY_KEYS } from '../../../shared/constants/routes'
import * as authApi from '../api/auth.api'
import { useAuthStore } from '../store/auth.store'

/**
 * One-time session hydration on app load.
 *
 * Attempts `GET /api/admin/me` exactly once (retry disabled, cached forever):
 *   - pending  -> store.authChecked stays false, render a full-page loader.
 *   - 200      -> setAuthenticated(admin).
 *   - 401      -> setUnauthenticated() — the normal "not logged in" signal.
 *
 * Children (the whole router) render only once `authChecked` is true, so the
 * login page never flashes before the probe resolves and there is no redirect
 * loop (the interceptor ignores 401s from `/admin/me`).
 */
export function AuthInitGate({ children }: { children: ReactNode }) {
  const authChecked = useAuthStore((s) => s.authChecked)
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated)
  const setUnauthenticated = useAuthStore((s) => s.setUnauthenticated)

  const { data, isSuccess, isError } = useQuery({
    queryKey: QUERY_KEYS.authMe,
    queryFn: authApi.getMe,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    if (isSuccess && data) {
      setAuthenticated(data)
    } else if (isError) {
      setUnauthenticated()
    }
  }, [isSuccess, isError, data, setAuthenticated, setUnauthenticated])

  if (!authChecked) {
    return <LoadingSpinner fullScreen label="Checking your session…" />
  }

  return <>{children}</>
}
