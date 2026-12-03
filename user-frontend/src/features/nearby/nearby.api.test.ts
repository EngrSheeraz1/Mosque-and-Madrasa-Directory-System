import { http, HttpResponse } from 'msw'
import { server } from '../../test/server'
import { makeNearbyMosque } from '../../test/fixtures'
import { getNearbyMosques } from './api/nearby.api'

function captureNearbyUrl(data = makeNearbyMosque()): { get: () => URL | undefined } {
  let url: URL | undefined
  server.use(
    http.get('*/api/mosques/nearby', ({ request }) => {
      url = new URL(request.url)
      return HttpResponse.json({ data: [data] })
    }),
  )
  return { get: () => url }
}

describe('nearby API', () => {
  it('maps longitude→lng and latitude→lat without swapping them', async () => {
    const captured = captureNearbyUrl()
    // Deliberately distinct values so a swap would be caught.
    await getNearbyMosques({ longitude: 73.05, latitude: 33.68 })
    const url = captured.get()
    expect(url?.searchParams.get('lng')).toBe('73.05')
    expect(url?.searchParams.get('lat')).toBe('33.68')
    // Explicitly prove they are not swapped.
    expect(url?.searchParams.get('lng')).not.toBe('33.68')
    expect(url?.searchParams.get('lat')).not.toBe('73.05')
  })

  it('sends the default maxDistance (10000) and limit (20)', async () => {
    const captured = captureNearbyUrl()
    await getNearbyMosques({ longitude: 73.05, latitude: 33.68 })
    const url = captured.get()
    expect(url?.searchParams.get('maxDistance')).toBe('10000')
    expect(url?.searchParams.get('limit')).toBe('20')
  })

  it('sends the selected radius, clamped to the backend maximum', async () => {
    const captured = captureNearbyUrl()
    await getNearbyMosques({ longitude: 73.05, latitude: 33.68, maxDistance: 25000 })
    expect(captured.get()?.searchParams.get('maxDistance')).toBe('25000')

    const captured2 = captureNearbyUrl()
    await getNearbyMosques({ longitude: 73.05, latitude: 33.68, maxDistance: 999999 })
    expect(captured2.get()?.searchParams.get('maxDistance')).toBe('50000')
  })

  it('returns the backend list as-is (nearest-first) and unwraps { data }', async () => {
    server.use(
      http.get('*/api/mosques/nearby', () =>
        HttpResponse.json({
          data: [
            makeNearbyMosque({ _id: 'a', distanceKm: 0.2, distanceMeters: 200 }),
            makeNearbyMosque({ _id: 'b', distanceKm: 1.1, distanceMeters: 1100 }),
          ],
        }),
      ),
    )
    const result = await getNearbyMosques({ longitude: 73, latitude: 33 })
    expect(result.map((m) => m._id)).toEqual(['a', 'b'])
  })

  it('returns an empty list for a valid query with no results', async () => {
    server.use(
      http.get('*/api/mosques/nearby', () => HttpResponse.json({ data: [] })),
    )
    await expect(
      getNearbyMosques({ longitude: 73, latitude: 33 }),
    ).resolves.toEqual([])
  })

  it('surfaces backend errors as a rejected promise', async () => {
    server.use(
      http.get('*/api/mosques/nearby', () =>
        HttpResponse.json(
          { message: 'Validation failed', errors: [] },
          { status: 400 },
        ),
      ),
    )
    await expect(
      getNearbyMosques({ longitude: 73, latitude: 33 }),
    ).rejects.toThrowError()
  })
})
