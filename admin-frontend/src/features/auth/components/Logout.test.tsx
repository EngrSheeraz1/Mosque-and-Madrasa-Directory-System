import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppRoutes } from '../../../app/router'
import { mockAdmin } from '../../../test/handlers'
import { useAuthStore } from '../store/auth.store'
import { renderWithProviders } from '../../../test/utils'

describe('logout', () => {
  // Test 15
  it('clears authentication and returns to the login page', async () => {
    useAuthStore.getState().setAuthenticated(mockAdmin)

    renderWithProviders(<AppRoutes />, { initialEntries: ['/'] })

    // Authenticated: protected shell is shown.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Dashboard' }),
    ).toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /logout/i }))

    // Back on the login page.
    expect(await screen.findByText(/admin sign in/i)).toBeInTheDocument()

    await waitFor(() =>
      expect(useAuthStore.getState().isAuthenticated).toBe(false),
    )
    expect(useAuthStore.getState().admin).toBeNull()
    // Logout does not un-check the session.
    expect(useAuthStore.getState().authChecked).toBe(true)
  })
})
