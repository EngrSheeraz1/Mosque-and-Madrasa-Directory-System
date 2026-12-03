import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderWithProviders } from '../../../test/utils'
import { server } from '../../../test/server'
import { makeListResponse, makeMosque } from '../../../test/fixtures'
import { AppRoutes } from '../../../app/router'

/** Register a capturing list handler and return the collected request URLs. */
function captureListRequests() {
  const urls: URL[] = []
  server.use(
    http.get('*/api/mosques', ({ request }) => {
      urls.push(new URL(request.url))
      return HttpResponse.json(makeListResponse([]))
    }),
  )
  return urls
}

/** The URL of the /mosques listing request (limit=12), if it happened. */
function listRequest(urls: URL[]): URL | undefined {
  return urls.find((u) => u.searchParams.get('limit') === '12')
}

describe('HomePage', () => {
  it('renders the latest mosques using sort=latest and limit=8', async () => {
    const urls: URL[] = []
    server.use(
      http.get('*/api/mosques', ({ request }) => {
        urls.push(new URL(request.url))
        return HttpResponse.json(
          makeListResponse([
            makeMosque({ _id: 'm1', mosqueName: 'Alpha Mosque' }),
            makeMosque({ _id: 'm2', mosqueName: 'Beta Mosque' }),
          ]),
        )
      }),
    )
    renderWithProviders(<AppRoutes />, { route: '/' })

    expect(await screen.findByText('Alpha Mosque')).toBeInTheDocument()
    expect(screen.getByText('Beta Mosque')).toBeInTheDocument()
    expect(urls[0].searchParams.get('sort')).toBe('latest')
    expect(urls[0].searchParams.get('limit')).toBe('8')
  })

  it('searches by mosque name → q, trimmed, and navigates to /mosques', async () => {
    const user = userEvent.setup()
    const urls = captureListRequests()
    renderWithProviders(<AppRoutes />, { route: '/' })

    await user.type(screen.getByLabelText('Mosque name'), '  Faisal  ')
    await user.click(screen.getByRole('button', { name: 'Search mosques' }))

    await waitFor(() => expect(listRequest(urls)).toBeDefined())
    const url = listRequest(urls) as URL
    expect(url.searchParams.get('q')).toBe('Faisal')
    expect(url.searchParams.has('city')).toBe(false)
    expect(url.searchParams.has('area')).toBe(false)
  })

  it('searches by city → city', async () => {
    const user = userEvent.setup()
    const urls = captureListRequests()
    renderWithProviders(<AppRoutes />, { route: '/' })

    await user.type(screen.getByLabelText('City'), 'Islamabad')
    await user.click(screen.getByRole('button', { name: 'Search mosques' }))

    await waitFor(() => expect(listRequest(urls)).toBeDefined())
    const url = listRequest(urls) as URL
    expect(url.searchParams.get('city')).toBe('Islamabad')
    expect(url.searchParams.has('q')).toBe(false)
  })

  it('searches by area → area', async () => {
    const user = userEvent.setup()
    const urls = captureListRequests()
    renderWithProviders(<AppRoutes />, { route: '/' })

    await user.type(screen.getByLabelText('Area'), 'F-8')
    await user.click(screen.getByRole('button', { name: 'Search mosques' }))

    await waitFor(() => expect(listRequest(urls)).toBeDefined())
    const url = listRequest(urls) as URL
    expect(url.searchParams.get('area')).toBe('F-8')
    expect(url.searchParams.has('q')).toBe(false)
  })

  it('omits empty search values', async () => {
    const user = userEvent.setup()
    const urls = captureListRequests()
    renderWithProviders(<AppRoutes />, { route: '/' })

    await user.click(screen.getByRole('button', { name: 'Search mosques' }))

    await waitFor(() => expect(listRequest(urls)).toBeDefined())
    const url = listRequest(urls) as URL
    expect(url.searchParams.has('q')).toBe(false)
    expect(url.searchParams.has('city')).toBe(false)
    expect(url.searchParams.has('area')).toBe(false)
  })

  it('navigates to /nearby via the Nearby button', async () => {
    const user = userEvent.setup()
    captureListRequests()
    renderWithProviders(<AppRoutes />, { route: '/' })

    await user.click(screen.getByRole('link', { name: 'Find Nearby Mosques' }))
    expect(screen.getByTestId('page-nearby')).toBeInTheDocument()
  })
})
