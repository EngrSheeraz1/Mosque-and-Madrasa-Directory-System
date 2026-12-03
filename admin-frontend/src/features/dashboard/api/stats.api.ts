import { api } from '../../../shared/lib/axios'
import type { ApiSuccess } from '../../../shared/types/api'
import type { AdminStats } from '../types/stats'

/** GET /admin/stats — protected; relative to VITE_API_URL, credentialed cookie. */
const ENDPOINT = '/admin/stats'

export async function getStats(): Promise<AdminStats> {
  const res = await api.get<ApiSuccess<AdminStats>>(ENDPOINT)
  return res.data.data
}
