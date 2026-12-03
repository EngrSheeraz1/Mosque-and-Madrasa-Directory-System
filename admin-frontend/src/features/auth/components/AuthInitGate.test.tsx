import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { AuthInitGate } from './AuthInitGate'
import { server } from '../../../test/server'
import { API_BASE, mockAdmin } from '../../../test/handlers'
import { useAuthStore } from '../store/auth.store'
import { setUnauthorizedHandler } from '../../../shared/lib/axios'
import { renderWithProviders } from '../../../test/utils'

function Child() {
  return <div>ready</div>
}

describe('AuthInitGate', () => {
  // Test 7
  it('calls GET /me exactly once during initialization', async () => {
    let calls = 0
    server.use(
      http.get(`${API_BASE}/admin/me`, () => {
        calls += 1
        return HttpResponse.json({ data: mockAdmin })
      }),
    )

    renderWithProviders(
      <AuthInitGate>
        <Child />
      </AuthInitGate>,
    )

    await screen.findByText('ready')
    expect(calls).toBe(1)
  })

  // Test 8
  it('shows a loading state while /me is pending, then renders children', async () => {
    server.use(
      http.get(`${API_BASE}/admin/me`, async () => {
        await delay(50)
        return HttpResponse.json({ data: mockAdmin })
      }),
    )

    renderWithProviders(
      <AuthInitGate>
        <Child />
      </AuthInitGate>,
    )

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText('ready')).not.toBeInTheDocument()

    await screen.findByText('ready')
  })

  // Test 9
  it('authenticates the user on a successful /me', async () => {
    renderWithProviders(
      <AuthInitGate>
        <Child />
      </AuthInitGate>,
    )

    await screen.findByText('ready')
    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(true)
    expect(state.admin).toEqual(mockAdmin)
    expect(state.authChecked).toBe(true)
  })

  // Test 10
  it('sets a checked-but-unauthenticated state on a /me 401', async () => {
    server.use(
      http.get(`${API_BASE}/admin/me`, () =>
        HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
      ),
    )

    renderWithProviders(
      <AuthInitGate>
        <Child />
      </AuthInitGate>,
    )

    await screen.findByText('ready')
    const state = useAuthStore.getState()
    expect(state.authChecked).toBe(true)
    expect(state.isAuthenticated).toBe(false)
    expect(state.admin).toBeNull()
  })

  // Test 11
  it('does not trigger the redirect handler on a /me 401 (no loop)', async () => {
    let calls = 0
    server.use(
      http.get(`${API_BASE}/admin/me`, () => {
        calls += 1
        return HttpResponse.json({ message: 'Unauthorized' }, { status: 401 })
      }),
    )
    const redirectHandler = vi.fn()
    setUnauthorizedHandler(redirectHandler)

    renderWithProviders(
      <AuthInitGate>
        <Child />
      </AuthInitGate>,
    )

    await screen.findByText('ready')
    expect(redirectHandler).not.toHaveBeenCalled()
    expect(calls).toBe(1)
  })
})
