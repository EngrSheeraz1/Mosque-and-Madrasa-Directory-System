import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderWithProviders } from '../../../test/utils'
import { server } from '../../../test/server'
import { makeListResponse, makeMosque } from '../../../test/fixtures'
import { AllMosquesPage } from './AllMosquesPage'

/** Handler that echoes the requested page in the meta and records requests. */
function captureEchoingList(mosques = [makeMosque()], totalPages = 3) {
  const urls: URL[] = []
  server.use(
    http.get('*/api/mosques', ({ request }) => {
      const url = new URL(request.url)
      urls.push(url)
      const page = Number(url.searchParams.get('page') ?? '1')
      return HttpResponse.json(makeListResponse(mosques, { page, totalPages }))
    }),
  )
  return urls
}

describe('AllMosquesPage', () => {
  it('initializes filters and the request from URL params', async () => {
    const urls = captureEchoingList()
    renderWithProviders(<AllMosquesPage />, {
      route: '/mosques?q=faisal&city=Islamabad&area=E-8',
    })

    expect(await screen.findByDisplayValue('faisal')).toBeInTheDocument()
    expect(screen.getByLabelText('City')).toHaveValue('Islamabad')
    expect(screen.getByLabelText('Area')).toHaveValue('E-8')

    const url = urls[0]
    expect(url.searchParams.get('q')).toBe('faisal')
    expect(url.searchParams.get('city')).toBe('Islamabad')
    expect(url.searchParams.get('area')).toBe('E-8')
  })

  it('shows name, city, address and a View Details link on each card', async () => {
    server.use(
      http.get('*/api/mosques', () =>
        HttpResponse.json(
          makeListResponse([
            makeMosque({
              _id: 'm1',
              mosqueName: 'Grand Mosque',
              city: 'Lahore',
              address: '123 Mall Road',
            }),
          ]),
        ),
      ),
    )
    renderWithProviders(<AllMosquesPage />, { route: '/mosques' })

    expect(await screen.findByText('Grand Mosque')).toBeInTheDocument()
    expect(screen.getByText('Lahore')).toBeInTheDocument()
    expect(screen.getByText('123 Mall Road')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View Details' })).toHaveAttribute(
      'href',
      '/mosques/m1',
    )
  })

  it('renders pagination from backend meta and advances pages', async () => {
    const user = userEvent.setup()
    const urls = captureEchoingList()
    renderWithProviders(<AllMosquesPage />, { route: '/mosques' })

    expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument()
    expect(
      urls.some((u) => u.searchParams.get('page') === '2'),
    ).toBe(true)
  })

  it('resets to page 1 when a filter changes', async () => {
    const user = userEvent.setup()
    const urls = captureEchoingList()
    renderWithProviders(<AllMosquesPage />, { route: '/mosques?q=old&page=2' })

    await screen.findByText('Page 2 of 3')
    urls.length = 0

    const nameInput = screen.getByLabelText('Mosque name')
    await user.clear(nameInput)
    await user.type(nameInput, 'new')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))

    await waitFor(() =>
      expect(urls.some((u) => u.searchParams.get('q') === 'new')).toBe(true),
    )
    const url = urls.find((u) => u.searchParams.get('q') === 'new') as URL
    expect(url.searchParams.get('page')).toBe('1')
  })

  it('clears filters', async () => {
    const user = userEvent.setup()
    const urls = captureEchoingList()
    renderWithProviders(<AllMosquesPage />, {
      route: '/mosques?q=faisal&city=Islamabad',
    })

    await screen.findByDisplayValue('faisal')
    urls.length = 0

    await user.click(screen.getByRole('button', { name: 'Clear' }))

    await waitFor(() => expect(urls.length).toBeGreaterThan(0))
    const url = urls[urls.length - 1]
    expect(url.searchParams.has('q')).toBe(false)
    expect(url.searchParams.has('city')).toBe(false)
  })

  it('shows an empty state when no mosques match', async () => {
    server.use(
      http.get('*/api/mosques', () => HttpResponse.json(makeListResponse([]))),
    )
    renderWithProviders(<AllMosquesPage />, { route: '/mosques' })
    expect(await screen.findByText(/no mosques found/i)).toBeInTheDocument()
  })

  it('shows an error state when the request fails', async () => {
    server.use(
      http.get('*/api/mosques', () =>
        HttpResponse.json({ message: 'Server error' }, { status: 500 }),
      ),
    )
    renderWithProviders(<AllMosquesPage />, { route: '/mosques' })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Server error')).toBeInTheDocument()
  })

  it('renders a placeholder when a mosque has no image', async () => {
    server.use(
      http.get('*/api/mosques', () =>
        HttpResponse.json(
          makeListResponse([makeMosque({ _id: 'm1', image: undefined })]),
        ),
      ),
    )
    renderWithProviders(<AllMosquesPage />, { route: '/mosques' })
    expect(
      await screen.findByTestId('mosque-card-placeholder'),
    ).toBeInTheDocument()
  })
})
