import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { AppRoutes } from '../../../app/router'
import { mockAdmin } from '../../../test/handlers'
import { useAuthStore } from '../store/auth.store'
import { renderWithProviders } from '../../../test/utils'

describe('GuestRoute (/login)', () => {
  it('keeps a checked, unauthenticated user on the login page', async () => {
    useAuthStore.getState().setUnauthenticated()

    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] })

    expect(await screen.findByText(/admin sign in/i)).toBeInTheDocument()
  })

  it('redirects an authenticated user from /login to the dashboard', async () => {
    useAuthStore.getState().setAuthenticated(mockAdmin)

    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Dashboard' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/admin sign in/i)).not.toBeInTheDocument()
  })

  it('does not redirect before auth initialization completes (authChecked=false)', () => {
    useAuthStore.setState({
      authChecked: false,
      isAuthenticated: false,
      admin: null,
    })

    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] })

    // Still checking: a loading state, neither the login form nor the dashboard.
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText(/admin sign in/i)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { level: 1, name: 'Dashboard' }),
    ).not.toBeInTheDocument()
  })
})
