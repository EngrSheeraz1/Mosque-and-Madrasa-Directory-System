import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { GalleryOverviewPage } from './GalleryOverviewPage'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { renderWithProviders } from '../../../test/utils'

function renderHub(initialEntries = ['/gallery']) {
  return renderWithProviders(
    <Routes>
      <Route path="/gallery" element={<GalleryOverviewPage />} />
    </Routes>,
    { initialEntries },
  )
}

describe('GalleryOverviewPage (galleries hub)', () => {
  it('lists mosques, each linking to its gallery management page', async () => {
    renderHub()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Galleries' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Jamia Masjid Fixture')).toBeInTheDocument()

    const link = screen.getByRole('link', {
      name: /manage gallery for jamia masjid fixture/i,
    })
    expect(link).toHaveAttribute('href', '/mosques/mosque-1/gallery')
    expect(
      screen.getByRole('link', { name: /manage gallery for masjid noor/i }),
    ).toHaveAttribute('href', '/mosques/mosque-2/gallery')
  })

  it('shows an empty state with an Add Mosque action when there are no mosques', async () => {
    server.use(
      http.get(`${API_BASE}/mosques`, () =>
        HttpResponse.json({
          data: [],
          meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
        }),
      ),
    )
    renderHub()

    expect(
      await screen.findByRole('heading', { name: /no mosques yet/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add Mosque' })).toHaveAttribute(
      'href',
      '/mosques/new',
    )
  })
})
