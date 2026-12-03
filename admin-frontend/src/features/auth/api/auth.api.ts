import { api } from '../../../shared/lib/axios'
import type { ApiSuccess } from '../../../shared/types/api'
import type { Admin, LoginCredentials } from '../types/auth'

/**
 * Admin auth API layer — the single place the auth endpoints are named.
 *
 * Contract FROZEN at Backend Phase 2 (§18). Paths are relative to the shared
 * Axios `baseURL` (VITE_API_URL), so the base URL is configured once, never
 * hardcoded here. Every call rides the HTTP-only cookie via `withCredentials`.
 */

const ENDPOINTS = {
  login: '/admin/login',
  logout: '/admin/logout',
  me: '/admin/me',
} as const

export async function login(credentials: LoginCredentials): Promise<Admin> {
  const res = await api.post<ApiSuccess<Admin>>(ENDPOINTS.login, credentials)
  return res.data.data
}

export async function logout(): Promise<void> {
  await api.post(ENDPOINTS.logout)
}

export async function getMe(): Promise<Admin> {
  const res = await api.get<ApiSuccess<Admin>>(ENDPOINTS.me)
  return res.data.data
}
