import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './ProtectedRoute'
import { useAuthStore } from '../store/auth.store'
import { mockAdmin } from '../../../test/handlers'

function renderGuard() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/admin" element={<div>protected content</div>} />
        </Route>
        <Route path="/login" element={<div>login page</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute', () => {
  // Test 12
  it('waits for authChecked: shows loading and neither redirects nor renders content', () => {
    useAuthStore.setState({ authChecked: false, isAuthenticated: false, admin: null })

    renderGuard()

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText('login page')).not.toBeInTheDocument()
    expect(screen.queryByText('protected content')).not.toBeInTheDocument()
  })

  // Test 13
  it('redirects to /login only after initialization finishes unauthenticated', () => {
    useAuthStore.getState().setUnauthenticated()

    renderGuard()

    expect(screen.getByText('login page')).toBeInTheDocument()
    expect(screen.queryByText('protected content')).not.toBeInTheDocument()
  })

  // Test 14
  it('renders protected content for an authenticated admin', () => {
    useAuthStore.getState().setAuthenticated(mockAdmin)

    renderGuard()

    expect(screen.getByText('protected content')).toBeInTheDocument()
    expect(screen.queryByText('login page')).not.toBeInTheDocument()
  })
})
