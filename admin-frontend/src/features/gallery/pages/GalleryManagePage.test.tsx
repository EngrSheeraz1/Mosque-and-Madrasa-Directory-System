import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { GalleryManagePage } from './GalleryManagePage'
import { AppRoutes } from '../../../app/router'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { renderWithProviders } from '../../../test/utils'
import { useAuthStore } from '../../auth'

const ID = 'mosque-1'

function renderPage(initialId = ID) {
  return renderWithProviders(
    <Routes>
      <Route path="/mosques/:id/gallery" element={<GalleryManagePage />} />
    </Routes>,
    { initialEntries: [`/mosques/${initialId}/gallery`] },
  )
}

describe('GalleryManagePage', () => {
  it('shows the mosque name and composes the uploader + manager', async () => {
    renderPage()

    expect(
      await screen.findByText(/managing images for jamia masjid fixture/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Gallery' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Add images' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Current gallery' }),
    ).toBeInTheDocument()
  })

  it('provides working Back to Mosque and Back to Mosques links', async () => {
    renderPage()
    await screen.findByText(/managing images for/i)

    expect(screen.getByRole('link', { name: 'Back to Mosque' })).toHaveAttribute(
      'href',
      `/mosques/${ID}`,
    )
    expect(screen.getByRole('link', { name: 'Back to Mosques' })).toHaveAttribute(
      'href',
      '/mosques',
    )
  })

  it('shows an invalid-link state on a 400', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Invalid id' }, { status: 400 }),
      ),
    )
    renderPage()
    expect(await screen.findByText(/invalid mosque link/i)).toBeInTheDocument()
  })

  it('shows a not-found state on a 404', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Not found' }, { status: 404 }),
      ),
    )
    renderPage()
    expect(await screen.findByText(/mosque not found/i)).toBeInTheDocument()
  })

  it('shows a generic error state on a 500', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Mosque service down' }, { status: 500 }),
      ),
    )
    renderPage()
    expect(await screen.findByText('Mosque service down')).toBeInTheDocument()
  })
})

describe('gallery route protection', () => {
  it('redirects to /login when unauthenticated', async () => {
    // authChecked=true + not authenticated -> ProtectedRoute redirects.
    useAuthStore.setState({ authChecked: true, isAuthenticated: false })

    renderWithProviders(<AppRoutes />, {
      initialEntries: [`/mosques/${ID}/gallery`],
    })

    expect(await screen.findByLabelText('Email')).toBeInTheDocument()
    expect(screen.queryByText(/managing images for/i)).not.toBeInTheDocument()
  })
})
