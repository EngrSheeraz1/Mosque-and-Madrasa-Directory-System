import { screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { renderWithProviders } from '../../../test/utils'
import { server } from '../../../test/server'
import { makeMosque } from '../../../test/fixtures'
import { MosqueDetailsPage } from './MosqueDetailsPage'

function renderDetails(id = 'm1') {
  return renderWithProviders(
    <Routes>
      <Route path="/mosques/:id" element={<MosqueDetailsPage />} />
    </Routes>,
    { route: `/mosques/${id}` },
  )
}

describe('MosqueDetailsPage', () => {
  it('renders all core mosque fields', async () => {
    server.use(
      http.get('*/api/mosques/m1', () =>
        HttpResponse.json({
          data: makeMosque({
            _id: 'm1',
            mosqueName: 'Faisal Mosque',
            imamName: 'Imam Abdullah',
            address: '123 Test Road',
            city: 'Islamabad',
            area: 'E-8',
            contactNumber: '+92 51 1234567',
            description: 'A large national mosque.',
          }),
        }),
      ),
    )
    renderDetails('m1')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Faisal Mosque' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Imam Abdullah/)).toBeInTheDocument()
    expect(screen.getByText('123 Test Road')).toBeInTheDocument()
    expect(screen.getByText(/Islamabad,\s*E-8/)).toBeInTheDocument()
    expect(screen.getByText('A large national mosque.')).toBeInTheDocument()

    const tel = screen.getByRole('link', { name: '+92 51 1234567' })
    expect(tel).toHaveAttribute('href', 'tel:+92511234567')
  })

  it('renders all six prayer timings', async () => {
    server.use(
      http.get('*/api/mosques/m1', () =>
        HttpResponse.json({ data: makeMosque({ _id: 'm1' }) }),
      ),
    )
    renderDetails('m1')

    const table = await screen.findByRole('table')
    for (const label of ['Fajr', 'Zuhr', 'Asr', 'Maghrib', 'Isha', 'Jumuah']) {
      expect(within(table).getByText(label)).toBeInTheDocument()
    }
    expect(within(table).getByText('05:12')).toBeInTheDocument()
    expect(within(table).getByText('After Zuhr')).toBeInTheDocument()
  })

  it('shows the madrasa name only when hasMadrasa is true', async () => {
    server.use(
      http.get('*/api/mosques/m1', () =>
        HttpResponse.json({
          data: makeMosque({
            _id: 'm1',
            hasMadrasa: true,
            madrasaName: 'Jamia Faisal',
          }),
        }),
      ),
    )
    renderDetails('m1')
    expect(await screen.findByText('Jamia Faisal')).toBeInTheDocument()
  })

  it('hides the madrasa name when hasMadrasa is false', async () => {
    server.use(
      http.get('*/api/mosques/m1', () =>
        HttpResponse.json({
          data: makeMosque({
            _id: 'm1',
            hasMadrasa: false,
            madrasaName: undefined,
          }),
        }),
      ),
    )
    renderDetails('m1')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByText('Jamia Faisal')).not.toBeInTheDocument()
    expect(screen.getByText('Not available')).toBeInTheDocument()
  })

  it('converts [lng, lat] for directions and shows the map fallback without a key', async () => {
    server.use(
      http.get('*/api/mosques/m1', () =>
        HttpResponse.json({
          data: makeMosque({
            _id: 'm1',
            location: { type: 'Point', coordinates: [73.0479, 33.6844] },
          }),
        }),
      ),
    )
    renderDetails('m1')

    const directions = await screen.findByRole('link', {
      name: /get directions/i,
    })
    expect(directions).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=33.6844,73.0479',
    )
    expect(
      screen.getByText(/map unavailable until a google maps api key/i),
    ).toBeInTheDocument()
  })

  it('shows a not-found state on a 404', async () => {
    server.use(
      http.get('*/api/mosques/missing', () =>
        HttpResponse.json({ message: 'Mosque not found' }, { status: 404 }),
      ),
    )
    renderDetails('missing')
    expect(await screen.findByText(/mosque not found/i)).toBeInTheDocument()
  })

  it('shows an invalid-link state on a 400', async () => {
    server.use(
      http.get('*/api/mosques/bad', () =>
        HttpResponse.json({ message: 'Invalid id' }, { status: 400 }),
      ),
    )
    renderDetails('bad')
    expect(await screen.findByText(/invalid mosque link/i)).toBeInTheDocument()
  })

  it('does not crash when optional fields are absent', async () => {
    server.use(
      http.get('*/api/mosques/m1', () =>
        HttpResponse.json({
          data: makeMosque({
            _id: 'm1',
            image: undefined,
            description: undefined,
            hasMadrasa: false,
            madrasaName: undefined,
          }),
        }),
      ),
    )
    renderDetails('m1')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Faisal Mosque' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: 'No image available' }),
    ).toBeInTheDocument()
  })
})
