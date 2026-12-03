import { afterEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api, setUnauthorizedHandler, shouldHandleUnauthorized } from './axios'
import { server } from '../../test/server'
import { API_BASE } from '../../test/handlers'
import { useAuthStore } from '../../features/auth/store/auth.store'

describe('shouldHandleUnauthorized (loop-safe 401 decision)', () => {
  it('ignores 401 from /admin/me (session probe)', () => {
    expect(shouldHandleUnauthorized('/admin/me', '/')).toBe(false)
  })

  it('ignores 401 from /admin/login (bad credentials shown inline)', () => {
    expect(shouldHandleUnauthorized('/admin/login', '/')).toBe(false)
  })

  it('does not act when already on /login', () => {
    expect(shouldHandleUnauthorized('/admin/stats', '/login')).toBe(false)
  })

  it('handles 401 from other protected endpoints', () => {
    expect(shouldHandleUnauthorized('/admin/stats', '/')).toBe(true)
  })
})

describe('axios 401 interceptor', () => {
  afterEach(() => {
    setUnauthorizedHandler(null)
    window.history.pushState({}, '', '/')
  })

  // Test 16
  it('clears auth on a 401 from another protected request', async () => {
    server.use(
      http.get(`${API_BASE}/admin/stats`, () =>
        HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
      ),
    )
    useAuthStore.getState().setAuthenticated({
      _id: 'x',
      name: 'X',
      email: 'x@example.com',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    setUnauthorizedHandler(() => useAuthStore.getState().logout())

    await expect(api.get('/admin/stats')).rejects.toBeDefined()

    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().admin).toBeNull()
  })

  // Test 17
  it('invokes the unauthorized handler exactly once per failing request', async () => {
    server.use(
      http.get(`${API_BASE}/admin/stats`, () =>
        HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
      ),
    )
    const handler = vi.fn()
    setUnauthorizedHandler(handler)

    await expect(api.get('/admin/stats')).rejects.toBeDefined()

    expect(handler).toHaveBeenCalledTimes(1)
  })

  // Test 18
  it('does not invoke the handler when already on /login', async () => {
    window.history.pushState({}, '', '/login')
    server.use(
      http.get(`${API_BASE}/admin/stats`, () =>
        HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
      ),
    )
    const handler = vi.fn()
    setUnauthorizedHandler(handler)

    await expect(api.get('/admin/stats')).rejects.toBeDefined()

    expect(handler).not.toHaveBeenCalled()
  })

  it('ignores a 401 from the /admin/me session probe (no loop)', async () => {
    server.use(
      http.get(`${API_BASE}/admin/me`, () =>
        HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
      ),
    )
    const handler = vi.fn()
    setUnauthorizedHandler(handler)

    await expect(api.get('/admin/me')).rejects.toBeDefined()

    expect(handler).not.toHaveBeenCalled()
  })
})
