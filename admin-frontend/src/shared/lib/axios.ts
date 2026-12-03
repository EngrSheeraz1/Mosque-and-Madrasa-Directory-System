import axios from 'axios'
import type { AxiosError, AxiosInstance } from 'axios'

/**
 * One shared Axios instance for every admin request.
 *
 *  - `baseURL` comes from VITE_API_URL (falls back to the documented dev URL so
 *    tests and a misconfigured dev env still resolve to the mocked backend).
 *  - `withCredentials: true` so the HTTP-only auth cookie rides along (§7).
 *
 * Loop-safe 401 handling lives here, but this file MUST NOT import feature code
 * (dependency rule: shared must not import features). Instead the auth feature
 * injects a callback via `setUnauthorizedHandler`; a null handler is a no-op.
 */

const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api'

export const api: AxiosInstance = axios.create({
  baseURL,
  withCredentials: true,
})

type UnauthorizedHandler = () => void

let unauthorizedHandler: UnauthorizedHandler | null = null

/**
 * App-level bridge: the auth feature registers what should happen when a
 * *relevant* protected request returns 401 (clear the store + redirect once).
 * Pass `null` to unregister (e.g. on unmount).
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

/**
 * Pure decision function — exported for direct unit testing.
 *
 * A 401 is only "handled" (clear auth + redirect) when it is NOT the session
 * probe or the login attempt, AND we are not already sitting on /login. This is
 * what keeps the interceptor loop-safe:
 *   - `GET /admin/me` 401 is the normal "not logged in" signal.
 *   - `POST /admin/login` 401 is a bad-credentials error shown inline.
 *   - already on `/login` -> nothing to redirect to, so do nothing.
 */
export function shouldHandleUnauthorized(
  requestUrl: string | undefined,
  currentPath: string,
): boolean {
  const url = requestUrl ?? ''
  if (url.includes('/admin/me')) return false
  if (url.includes('/admin/login')) return false
  if (currentPath === '/login') return false
  return true
}

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      const currentPath =
        typeof window !== 'undefined' ? window.location.pathname : '/'
      if (shouldHandleUnauthorized(error.config?.url, currentPath)) {
        // Handle at most once per failing request; the handler itself redirects
        // to /login, after which further probe/login 401s are ignored above.
        unauthorizedHandler?.()
      }
    }
    return Promise.reject(error)
  },
)
