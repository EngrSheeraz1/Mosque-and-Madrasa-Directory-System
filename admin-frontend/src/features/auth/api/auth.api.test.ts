import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { getMe, login, logout } from './auth.api'
import { server } from '../../../test/server'
import {
  API_BASE,
  AUTH_MESSAGES,
  mockAdmin,
  validCredentials,
} from '../../../test/handlers'

const ADMIN_KEYS = ['_id', 'createdAt', 'email', 'name', 'updatedAt']

describe('auth.api against the frozen MSW contract', () => {
  it('the admin fixture uses the real backend shape (_id + timestamps, no id alias)', () => {
    expect(Object.keys(mockAdmin).sort()).toEqual(ADMIN_KEYS)
    expect(mockAdmin).not.toHaveProperty('id')
  })

  it('login() posts to {VITE_API_URL}/admin/login and returns the exact admin shape', async () => {
    let capturedPath = ''
    server.use(
      http.post(`${API_BASE}/admin/login`, async ({ request }) => {
        capturedPath = new URL(request.url).pathname
        return HttpResponse.json({ data: mockAdmin })
      }),
    )

    const admin = await login(validCredentials)

    expect(capturedPath).toBe('/api/admin/login')
    expect(admin).toEqual(mockAdmin)
    expect(Object.keys(admin).sort()).toEqual(ADMIN_KEYS)
  })

  it('login() rejects with the frozen 401 { message } for bad credentials', async () => {
    await expect(
      login({ email: 'admin@example.com', password: 'wrong' }),
    ).rejects.toMatchObject({
      response: {
        status: 401,
        data: { message: AUTH_MESSAGES.invalidCredentials },
      },
    })
  })

  it('getMe() returns the exact admin shape from /admin/me', async () => {
    const admin = await getMe()
    expect(admin).toEqual(mockAdmin)
  })

  it('getMe() surfaces the frozen 401 { message } when unauthenticated', async () => {
    server.use(
      http.get(`${API_BASE}/admin/me`, () =>
        HttpResponse.json(
          { message: AUTH_MESSAGES.unauthenticated },
          { status: 401 },
        ),
      ),
    )

    await expect(getMe()).rejects.toMatchObject({
      response: {
        status: 401,
        data: { message: AUTH_MESSAGES.unauthenticated },
      },
    })
  })

  it('logout() posts to {VITE_API_URL}/admin/logout and resolves', async () => {
    let capturedPath = ''
    server.use(
      http.post(`${API_BASE}/admin/logout`, ({ request }) => {
        capturedPath = new URL(request.url).pathname
        return HttpResponse.json({ data: { success: true } })
      }),
    )

    await expect(logout()).resolves.toBeUndefined()
    expect(capturedPath).toBe('/api/admin/logout')
  })
})
