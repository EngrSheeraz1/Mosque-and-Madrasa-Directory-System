import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { delay, http, HttpResponse } from 'msw'
import { MosqueViewPage } from './MosqueViewPage'
import { MosqueEditPage } from './MosqueEditPage'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { makeMosque } from '../../../test/fixtures'
import { renderWithProviders } from '../../../test/utils'

const ID = 'mosque-42'

beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
})

function renderView(initialId = ID) {
  return renderWithProviders(
    <Routes>
      <Route path="/mosques/:id" element={<MosqueViewPage />} />
      <Route path="/mosques/:id/edit" element={<MosqueEditPage />} />
    </Routes>,
    { initialEntries: [`/mosques/${initialId}`] },
  )
}

describe('MosqueViewPage', () => {
  it('renders every field, all six timings, and the coordinates', async () => {
    renderView()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Jamia Masjid Fixture' }),
    ).toBeInTheDocument()
    // Core fields
    expect(screen.getByText('Imam Abdullah')).toBeInTheDocument()
    expect(screen.getByText('1 Fixture Road')).toBeInTheDocument()
    expect(screen.getByText('Islamabad')).toBeInTheDocument()
    expect(screen.getByText('G-10')).toBeInTheDocument()
    expect(screen.getByText('+92 300 1234567')).toBeInTheDocument()
    expect(screen.getByText('A fixture mosque used in tests.')).toBeInTheDocument()
    // Madrasa (conditional): Yes + name
    expect(screen.getByText('Yes')).toBeInTheDocument()
    expect(screen.getByText('Madrasa Al-Noor')).toBeInTheDocument()
    // All six prayer timings
    for (const value of ['05:00', '13:00', '16:30', '18:45', '20:00', '13:30']) {
      expect(screen.getByText(value)).toBeInTheDocument()
    }
    // Coordinates (latitude = coords[1], longitude = coords[0])
    expect(screen.getByText('33.7')).toBeInTheDocument()
    expect(screen.getByText('73.06')).toBeInTheDocument()
    // Map fallback (no key in tests)
    expect(screen.getByRole('note')).toHaveTextContent(/map unavailable/i)
  })

  it('links to gallery management for the mosque', async () => {
    renderView()
    await screen.findByRole('heading', { level: 1, name: 'Jamia Masjid Fixture' })

    expect(
      screen.getByRole('link', { name: /manage gallery/i }),
    ).toHaveAttribute('href', `/mosques/${ID}/gallery`)
  })

  it('hides the madrasa name when the mosque has no madrasa', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, ({ params }) =>
        HttpResponse.json({
          data: makeMosque({
            _id: String(params.id),
            hasMadrasa: false,
            madrasaName: undefined,
          }),
        }),
      ),
    )
    renderView()
    await screen.findByRole('heading', { level: 1 })

    expect(screen.getByText('No')).toBeInTheDocument()
    expect(screen.queryByText('Madrasa Al-Noor')).not.toBeInTheDocument()
  })

  it('shows a placeholder when the mosque has no image', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, ({ params }) =>
        HttpResponse.json({
          data: makeMosque({ _id: String(params.id), image: undefined }),
        }),
      ),
    )
    renderView()
    await screen.findByRole('heading', { level: 1 })

    expect(screen.getByRole('img', { name: /no image/i })).toBeInTheDocument()
  })

  it('navigates to the edit page from the Edit action', async () => {
    const user = userEvent.setup()
    renderView()
    await screen.findByRole('heading', { level: 1, name: 'Jamia Masjid Fixture' })

    await user.click(screen.getByRole('link', { name: /edit mosque/i }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Edit Mosque' }),
    ).toBeInTheDocument()
  })

  it('shows a loading state while the mosque is being fetched', () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, async ({ params }) => {
        await delay(40)
        return HttpResponse.json({ data: makeMosque({ _id: String(params.id) }) })
      }),
    )
    renderView()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('shows an invalid-link state on a 400', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Invalid id' }, { status: 400 }),
      ),
    )
    renderView()
    expect(await screen.findByText(/invalid mosque link/i)).toBeInTheDocument()
  })

  it('shows a not-found state on a 404', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Not found' }, { status: 404 }),
      ),
    )
    renderView()
    expect(await screen.findByText(/mosque not found/i)).toBeInTheDocument()
  })

  it('shows a generic error state on a 500', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Server on fire' }, { status: 500 }),
      ),
    )
    renderView()
    expect(await screen.findByText('Server on fire')).toBeInTheDocument()
  })
})
