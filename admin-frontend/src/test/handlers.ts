import { http, HttpResponse } from 'msw'
import type { Admin, LoginCredentials } from '../features/auth/types/auth'
import {
  makeGalleryImage,
  makeMosque,
  mockGallery,
  mockMosques,
  mockStats,
} from './fixtures'

/**
 * Mocked admin-auth contract — mirrors the FROZEN Backend Phase 2 envelopes
 * exactly (§18) so tests exercise the same shapes the live server returns:
 *   - success        -> { data }
 *   - login/me 401   -> { message }
 *   - admin shape    -> { _id, name, email, createdAt, updatedAt }
 * Endpoints are matched against VITE_API_URL (see src/test config).
 */

const API_BASE = 'http://localhost:5000/api'

/** Frozen error messages (must match the backend verbatim). */
export const AUTH_MESSAGES = {
  invalidCredentials: 'Invalid email or password',
  unauthenticated: 'Authentication required',
} as const

export const mockAdmin: Admin = {
  _id: '665f1b2c9d4e8a0012a34b56',
  name: 'Site Administrator',
  email: 'admin@example.com',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

/** The single valid credential pair the MOCK backend accepts (not the real seed). */
export const validCredentials: LoginCredentials = {
  email: 'admin@example.com',
  password: 'correct-horse-battery',
}

export const handlers = [
  // POST /api/admin/login — bad credentials -> 401 (shown inline, no redirect).
  http.post(`${API_BASE}/admin/login`, async ({ request }) => {
    const body = (await request.json()) as LoginCredentials
    if (
      body.email === validCredentials.email &&
      body.password === validCredentials.password
    ) {
      return HttpResponse.json({ data: mockAdmin })
    }
    return HttpResponse.json(
      { message: AUTH_MESSAGES.invalidCredentials },
      { status: 401 },
    )
  }),

  // POST /api/admin/logout — clears the cookie server-side; here just 200.
  http.post(`${API_BASE}/admin/logout`, () =>
    HttpResponse.json({ data: { success: true } }),
  ),

  // GET /api/admin/me — default: an authenticated session. Tests that need the
  // "not logged in" path override this with a 401 ({ message } per contract).
  http.get(`${API_BASE}/admin/me`, () => HttpResponse.json({ data: mockAdmin })),

  // GET /api/admin/stats — dashboard totals (frozen Backend Phase 7).
  http.get(`${API_BASE}/admin/stats`, () => HttpResponse.json({ data: mockStats })),

  // GET /api/mosques — paginated admin list (echoes page/limit into meta).
  http.get(`${API_BASE}/mosques`, ({ request }) => {
    const url = new URL(request.url)
    const page = Number(url.searchParams.get('page') ?? '1')
    const limit = Number(url.searchParams.get('limit') ?? '12')
    return HttpResponse.json({
      data: mockMosques,
      meta: { page, limit, total: mockMosques.length, totalPages: 1 },
    })
  }),

  // POST /api/mosques — multipart create -> 201 { data: Mosque } (frozen Phase 5).
  http.post(`${API_BASE}/mosques`, async ({ request }) => {
    const form = await request.formData()
    const created = makeMosque({
      _id: 'created-1',
      mosqueName: String(form.get('mosqueName') ?? 'New Mosque'),
    })
    return HttpResponse.json({ data: created }, { status: 201 })
  }),

  // GET /api/mosques/:id — single mosque detail (frozen Phase 5).
  http.get(`${API_BASE}/mosques/:id`, ({ params }) =>
    HttpResponse.json({ data: makeMosque({ _id: String(params.id) }) }),
  ),

  // PUT /api/mosques/:id — multipart full replacement -> 200 { data: Mosque }.
  http.put(`${API_BASE}/mosques/:id`, async ({ params, request }) => {
    const form = await request.formData()
    const updated = makeMosque({
      _id: String(params.id),
      mosqueName: String(form.get('mosqueName') ?? 'Updated Mosque'),
    })
    return HttpResponse.json({ data: updated })
  }),

  // DELETE /api/mosques/:id — success envelope (frozen Backend Phase 5).
  http.delete(`${API_BASE}/mosques/:id`, () =>
    HttpResponse.json({ data: { success: true } }),
  ),

  // GET /api/mosques/:id/gallery — PUBLIC read, backend order (frozen Phase 6).
  http.get(`${API_BASE}/mosques/:id/gallery`, () =>
    HttpResponse.json({ data: mockGallery }),
  ),

  // POST /api/gallery — protected multipart batch upload -> 201 { data: [] }.
  http.post(`${API_BASE}/gallery`, async ({ request }) => {
    const form = await request.formData()
    const files = form.getAll('images')
    const created = files.map((_file, index) =>
      makeGalleryImage({ _id: `uploaded-${index + 1}` }),
    )
    return HttpResponse.json({ data: created }, { status: 201 })
  }),

  // DELETE /api/gallery/:id — success envelope (frozen Backend Phase 6).
  http.delete(`${API_BASE}/gallery/:id`, () =>
    HttpResponse.json({ data: { success: true } }),
  ),
]

export { API_BASE }
