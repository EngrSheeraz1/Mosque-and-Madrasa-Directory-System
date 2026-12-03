import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { LoginPage } from '../pages/LoginPage'
import { AppRoutes } from '../../../app/router'
import { server } from '../../../test/server'
import { API_BASE, mockAdmin, validCredentials } from '../../../test/handlers'
import { useAuthStore } from '../store/auth.store'
import { setUnauthorizedHandler } from '../../../shared/lib/axios'
import { renderWithProviders } from '../../../test/utils'

async function fillAndSubmit(
  email: string,
  password: string,
): Promise<ReturnType<typeof userEvent.setup>> {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: /sign in/i }))
  return user
}

describe('LoginForm', () => {
  // Test 1
  it('renders the login page with email, password and submit', () => {
    renderWithProviders(<LoginPage />, { initialEntries: ['/login'] })

    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
  })

  // Test 2
  it('submits the entered credentials to POST /admin/login', async () => {
    let capturedBody: unknown = null
    server.use(
      http.post(`${API_BASE}/admin/login`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json({ data: mockAdmin })
      }),
    )

    renderWithProviders(<LoginPage />, { initialEntries: ['/login'] })
    await fillAndSubmit(validCredentials.email, validCredentials.password)

    await waitFor(() =>
      expect(capturedBody).toEqual({
        email: validCredentials.email,
        password: validCredentials.password,
      }),
    )
  })

  // Test 3
  it('stores the admin in the auth store on a successful login', async () => {
    renderWithProviders(<LoginPage />, { initialEntries: ['/login'] })
    await fillAndSubmit(validCredentials.email, validCredentials.password)

    await waitFor(() =>
      expect(useAuthStore.getState().isAuthenticated).toBe(true),
    )
    expect(useAuthStore.getState().admin).toEqual(mockAdmin)
  })

  // Test 4
  it('redirects to the protected dashboard after a successful login', async () => {
    // Session already checked (not logged in) so /login renders without the gate.
    useAuthStore.getState().setUnauthenticated()

    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] })
    await fillAndSubmit(validCredentials.email, validCredentials.password)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Dashboard' }),
    ).toBeInTheDocument()
  })

  // Test 5
  it('shows an inline error for invalid credentials', async () => {
    renderWithProviders(<LoginPage />, { initialEntries: ['/login'] })
    await fillAndSubmit('admin@example.com', 'wrong-password')

    expect(
      await screen.findByText(/invalid email or password/i),
    ).toBeInTheDocument()
  })

  // Test 6
  it('does not trigger the global redirect logic on a login 401', async () => {
    useAuthStore.getState().setUnauthenticated()
    const redirectHandler = vi.fn()
    setUnauthorizedHandler(redirectHandler)

    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] })
    await fillAndSubmit('admin@example.com', 'wrong-password')

    // Error surfaces inline and we stay on the login page.
    expect(
      await screen.findByText(/invalid email or password/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/admin sign in/i)).toBeInTheDocument()
    expect(redirectHandler).not.toHaveBeenCalled()
  })
})
