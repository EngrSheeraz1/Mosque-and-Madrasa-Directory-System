import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderWithProviders } from '../../../test/utils'
import { server } from '../../../test/server'
import { makeNearbyMosque } from '../../../test/fixtures'
import type { NearbyMosque } from '../types/nearby'
import * as geoSupport from '../lib/geoSupport'
import { NearbyMosquesPage } from './NearbyMosquesPage'

// --- geolocation mocking ---------------------------------------------------

function installGeolocation() {
  const getCurrentPosition = vi.fn()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition },
  })
  return getCurrentPosition
}

function geoSuccess(latitude: number, longitude: number) {
  const fn = installGeolocation()
  fn.mockImplementation((success: PositionCallback) =>
    success({ coords: { latitude, longitude } } as unknown as GeolocationPosition),
  )
  return fn
}

function geoErrorCode(code: number) {
  const fn = installGeolocation()
  fn.mockImplementation((_s: PositionCallback, error: PositionErrorCallback) =>
    error({ code } as unknown as GeolocationPositionError),
  )
  return fn
}

// --- nearby endpoint -------------------------------------------------------

function serveNearby(mosques: NearbyMosque[]) {
  const urls: URL[] = []
  server.use(
    http.get('*/api/mosques/nearby', ({ request }) => {
      urls.push(new URL(request.url))
      return HttpResponse.json({ data: mosques })
    }),
  )
  return urls
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'geolocation')
  vi.restoreAllMocks()
})

const useMyLocation = { name: /use my location/i }

describe('NearbyMosquesPage', () => {
  it('shows the initial "Use my location" state and does not fetch yet', () => {
    const urls = serveNearby([])
    installGeolocation()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    expect(screen.getByRole('button', useMyLocation)).toBeInTheDocument()
    expect(
      screen.getByText(/we use your location only to find mosques/i),
    ).toBeInTheDocument()
    expect(urls).toHaveLength(0)
  })

  it('requests geolocation when the button is clicked', async () => {
    serveNearby([])
    const getCurrentPosition = installGeolocation()
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('disables the button while a request is pending', async () => {
    serveNearby([])
    const getCurrentPosition = installGeolocation() // never calls back
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    const pending = screen.getByRole('button', { name: /getting location/i })
    expect(pending).toBeDisabled()
    await user.click(pending)
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('renders results nearest-first with distances, preserving order', async () => {
    serveNearby([
      makeNearbyMosque({ _id: 'near', mosqueName: 'Near Mosque', distanceKm: 0.2, distanceMeters: 200 }),
      makeNearbyMosque({ _id: 'mid', mosqueName: 'Mid Mosque', distanceKm: 1.1, distanceMeters: 1100 }),
      makeNearbyMosque({ _id: 'far', mosqueName: 'Far Mosque', distanceKm: 4.8, distanceMeters: 4800 }),
    ])
    geoSuccess(33.68, 73.05)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(await screen.findByText('Near Mosque')).toBeInTheDocument()

    const order = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent)
    expect(order).toEqual(['Near Mosque', 'Mid Mosque', 'Far Mosque'])

    expect(screen.getByText('200 m away')).toBeInTheDocument()
    expect(screen.getByText('1.10 km away')).toBeInTheDocument()
    expect(screen.getByText('4.80 km away')).toBeInTheDocument()
  })

  it('shows name, city, area, address and a View Details link per result', async () => {
    serveNearby([
      makeNearbyMosque({
        _id: 'm1',
        mosqueName: 'Grand Mosque',
        city: 'Lahore',
        area: 'DHA',
        address: '123 Mall Road',
      }),
    ])
    geoSuccess(33, 73)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(await screen.findByText('Grand Mosque')).toBeInTheDocument()
    expect(screen.getByText('Lahore')).toBeInTheDocument()
    expect(screen.getByText('DHA')).toBeInTheDocument()
    expect(screen.getByText('123 Mall Road')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View Details' })).toHaveAttribute(
      'href',
      '/mosques/m1',
    )
  })

  it('renders a placeholder when a result has no image', async () => {
    serveNearby([makeNearbyMosque({ _id: 'm1', image: undefined })])
    geoSuccess(33, 73)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(
      await screen.findByTestId('mosque-card-placeholder'),
    ).toBeInTheDocument()
  })

  it('renders a zero-distance result correctly', async () => {
    serveNearby([makeNearbyMosque({ _id: 'm1', distanceKm: 0, distanceMeters: 0 })])
    geoSuccess(33, 73)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(await screen.findByText('0 m away')).toBeInTheDocument()
  })

  it('defaults the radius to 10 km and requests maxDistance=10000', async () => {
    const urls = serveNearby([makeNearbyMosque()])
    geoSuccess(33, 73)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(await screen.findByLabelText('Search radius')).toHaveValue('10000')
    await waitFor(() => expect(urls.length).toBeGreaterThan(0))
    expect(urls[0].searchParams.get('maxDistance')).toBe('10000')
  })

  it('refetches on radius change without requesting location again', async () => {
    const urls = serveNearby([makeNearbyMosque()])
    const getCurrentPosition = geoSuccess(33, 73)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    await screen.findByLabelText('Search radius')
    await waitFor(() =>
      expect(urls.some((u) => u.searchParams.get('maxDistance') === '10000')).toBe(true),
    )

    await user.selectOptions(screen.getByLabelText('Search radius'), '25000')
    await waitFor(() =>
      expect(urls.some((u) => u.searchParams.get('maxDistance') === '25000')).toBe(true),
    )
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('shows an empty state that mentions the selected radius', async () => {
    serveNearby([])
    geoSuccess(33, 73)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(
      await screen.findByText(/within 10 km of your location/i),
    ).toBeInTheDocument()
  })

  it('shows permission-denied guidance with a retry', async () => {
    serveNearby([])
    geoErrorCode(1)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(
      await screen.findByText(/location permission was denied/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })

  it('shows timeout guidance', async () => {
    serveNearby([])
    geoErrorCode(3)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(
      await screen.findByText(/location request timed out/i),
    ).toBeInTheDocument()
  })

  it('shows unsupported guidance when geolocation is missing', async () => {
    serveNearby([])
    // No geolocation installed → unsupported.
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(
      await screen.findByText(/does not support location access/i),
    ).toBeInTheDocument()
  })

  it('shows the HTTPS-required message in an insecure context', async () => {
    vi.spyOn(geoSupport, 'isInsecureContext').mockReturnValue(true)
    serveNearby([])
    installGeolocation()
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(await screen.findByText(/requires https/i)).toBeInTheDocument()
  })

  it('recovers when the user retries after a failure', async () => {
    serveNearby([makeNearbyMosque({ _id: 'm1', mosqueName: 'Recovered Mosque' })])
    const getCurrentPosition = installGeolocation()
    getCurrentPosition
      .mockImplementationOnce((_s: PositionCallback, error: PositionErrorCallback) =>
        error({ code: 3 } as unknown as GeolocationPositionError),
      )
      .mockImplementationOnce((success: PositionCallback) =>
        success({ coords: { latitude: 33, longitude: 73 } } as unknown as GeolocationPosition),
      )
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(
      await screen.findByText(/location request timed out/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByText('Recovered Mosque')).toBeInTheDocument()
  })

  it('renders an ErrorState when the nearby request fails', async () => {
    server.use(
      http.get('*/api/mosques/nearby', () =>
        HttpResponse.json({ message: 'Validation failed' }, { status: 400 }),
      ),
    )
    geoSuccess(33, 73)
    const user = userEvent.setup()
    renderWithProviders(<NearbyMosquesPage />, { route: '/nearby' })

    await user.click(screen.getByRole('button', useMyLocation))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Validation failed')).toBeInTheDocument()
  })
})
