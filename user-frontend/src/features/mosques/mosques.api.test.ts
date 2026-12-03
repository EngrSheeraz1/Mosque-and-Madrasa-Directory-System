import { http, HttpResponse } from 'msw'
import { server } from '../../test/server'
import { makeListResponse, makeMosque } from '../../test/fixtures'
import { getMosque, getMosques } from './api/mosques.api'

function captureListUrl(): { get: () => URL | undefined } {
  let url: URL | undefined
  server.use(
    http.get('*/api/mosques', ({ request }) => {
      url = new URL(request.url)
      return HttpResponse.json(makeListResponse([]))
    }),
  )
  return { get: () => url }
}

describe('mosques API', () => {
  it('sends page, limit, q, city and area for the list', async () => {
    const captured = captureListUrl()
    await getMosques({
      page: 2,
      limit: 12,
      q: 'faisal',
      city: 'Islamabad',
      area: 'E-8',
    })
    const url = captured.get()
    expect(url?.searchParams.get('page')).toBe('2')
    expect(url?.searchParams.get('limit')).toBe('12')
    expect(url?.searchParams.get('q')).toBe('faisal')
    expect(url?.searchParams.get('city')).toBe('Islamabad')
    expect(url?.searchParams.get('area')).toBe('E-8')
  })

  it('omits empty / whitespace-only search values', async () => {
    const captured = captureListUrl()
    await getMosques({ page: 1, limit: 12, q: '   ', city: '', area: undefined })
    const url = captured.get()
    expect(url?.searchParams.has('q')).toBe(false)
    expect(url?.searchParams.has('city')).toBe(false)
    expect(url?.searchParams.has('area')).toBe(false)
  })

  it('sends sort=latest and limit=8 for the latest list', async () => {
    const captured = captureListUrl()
    await getMosques({ page: 1, limit: 8, sort: 'latest' })
    const url = captured.get()
    expect(url?.searchParams.get('sort')).toBe('latest')
    expect(url?.searchParams.get('limit')).toBe('8')
  })

  it('fetches a single mosque by id and unwraps { data }', async () => {
    let path = ''
    server.use(
      http.get('*/api/mosques/:id', ({ request, params }) => {
        path = new URL(request.url).pathname
        return HttpResponse.json({ data: makeMosque({ _id: String(params.id) }) })
      }),
    )
    const mosque = await getMosque('xyz789')
    expect(path).toBe('/api/mosques/xyz789')
    expect(mosque._id).toBe('xyz789')
  })

  it('surfaces backend errors as a rejected promise', async () => {
    server.use(
      http.get('*/api/mosques', () =>
        HttpResponse.json({ message: 'Server exploded' }, { status: 500 }),
      ),
    )
    await expect(getMosques({ page: 1 })).rejects.toThrowError()
  })
})
