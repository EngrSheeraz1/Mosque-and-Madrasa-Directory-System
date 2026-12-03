import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MosqueListPage } from './MosqueListPage'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { mockMosques } from '../../../test/fixtures'
import { renderWithProviders } from '../../../test/utils'

type ParamBag = Record<string, string>

/** Install a GET /mosques handler that records the query of every request. */
function captureListRequests(
  data = mockMosques,
  meta = { page: 1, limit: 12, total: mockMosques.length, totalPages: 1 },
): ParamBag[] {
  const captured: ParamBag[] = []
  server.use(
    http.get(`${API_BASE}/mosques`, ({ request }) => {
      const url = new URL(request.url)
      captured.push(Object.fromEntries(url.searchParams.entries()))
      const page = Number(url.searchParams.get('page') ?? '1')
      return HttpResponse.json({ data, meta: { ...meta, page } })
    }),
  )
  return captured
}

describe('MosqueListPage — data & rendering', () => {
  it('renders mosque rows from the backend', async () => {
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })

    expect(await screen.findByText('Jamia Masjid Fixture')).toBeInTheDocument()
    expect(screen.getByText('Masjid Noor')).toBeInTheDocument()
    expect(screen.getByText('Islamabad')).toBeInTheDocument()
    expect(screen.getByText('Lahore')).toBeInTheDocument()
    expect(screen.getAllByText('Imam Abdullah').length).toBeGreaterThanOrEqual(1)
  })

  it('uses a placeholder when a mosque has no image', async () => {
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText('Jamia Masjid Fixture')

    // mosque-1 has an image (alt = name); mosque-2 has none (placeholder).
    expect(
      screen.getByRole('img', { name: 'Jamia Masjid Fixture' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'No image' })).toBeInTheDocument()
  })

  it('shows correct madrasa status per row', async () => {
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText('Jamia Masjid Fixture')

    expect(screen.getByText('Yes')).toBeInTheDocument()
    expect(screen.getByText('Madrasa Al-Noor')).toBeInTheDocument()
    expect(screen.getByText('No')).toBeInTheDocument()
  })

  it('drives pagination from the backend meta', async () => {
    captureListRequests(mockMosques, {
      page: 1,
      limit: 12,
      total: 30,
      totalPages: 3,
    })

    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText('Jamia Masjid Fixture')

    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })
})

describe('MosqueListPage — URL params, filters & pagination', () => {
  it('initializes page/q/city/area from the URL and sends them to the API', async () => {
    const captured = captureListRequests()

    renderWithProviders(<MosqueListPage />, {
      initialEntries: ['/mosques?page=2&q=noor&city=Lahore&area=Gulberg'],
    })
    await screen.findByText('Jamia Masjid Fixture')

    // Inputs reflect the URL.
    expect(screen.getByLabelText('Search')).toHaveValue('noor')
    expect(screen.getByLabelText('City')).toHaveValue('Lahore')
    expect(screen.getByLabelText('Area')).toHaveValue('Gulberg')

    // Request carries the same params + fixed limit/sort.
    expect(captured.at(-1)).toEqual({
      page: '2',
      limit: '12',
      sort: 'latest',
      q: 'noor',
      city: 'Lahore',
      area: 'Gulberg',
    })
  })

  it('resets to page 1 when a filter changes', async () => {
    const captured = captureListRequests()
    const user = userEvent.setup()

    renderWithProviders(<MosqueListPage />, {
      initialEntries: ['/mosques?page=3'],
    })
    await screen.findByText('Jamia Masjid Fixture')
    expect(captured.at(-1)?.page).toBe('3')

    await user.type(screen.getByLabelText('Search'), 'noor')
    await user.click(screen.getByRole('button', { name: 'Search' }))

    await waitFor(() => expect(captured.at(-1)?.q).toBe('noor'))
    expect(captured.at(-1)?.page).toBe('1')
  })

  it('clears filters back to page 1 with no filter params', async () => {
    const captured = captureListRequests()
    const user = userEvent.setup()

    renderWithProviders(<MosqueListPage />, {
      initialEntries: ['/mosques?q=noor&city=Lahore&page=2'],
    })
    await screen.findByText('Jamia Masjid Fixture')

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))

    await waitFor(() => expect(captured.at(-1)?.q).toBeUndefined())
    expect(captured.at(-1)?.city).toBeUndefined()
    expect(captured.at(-1)?.page).toBe('1')
    expect(screen.getByLabelText('Search')).toHaveValue('')
  })
})

describe('MosqueListPage — empty & error states', () => {
  it('distinguishes an empty database', async () => {
    captureListRequests([], { page: 1, limit: 12, total: 0, totalPages: 0 })

    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })

    expect(
      await screen.findByRole('heading', { name: /no mosques yet/i }),
    ).toBeInTheDocument()
  })

  it('distinguishes no results for active filters', async () => {
    captureListRequests([], { page: 1, limit: 12, total: 0, totalPages: 0 })

    renderWithProviders(<MosqueListPage />, {
      initialEntries: ['/mosques?q=zzz'],
    })

    expect(
      await screen.findByText(/no mosques match your filters/i),
    ).toBeInTheDocument()
  })

  it('renders an error state when the list request fails', async () => {
    server.use(
      http.get(`${API_BASE}/mosques`, () =>
        HttpResponse.json({ message: 'List unavailable' }, { status: 500 }),
      ),
    )

    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('List unavailable')).toBeInTheDocument()
  })
})
