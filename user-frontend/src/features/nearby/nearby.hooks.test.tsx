import type { ReactNode } from 'react'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { createQueryClient } from '../../app/queryClient'
import { server } from '../../test/server'
import { makeNearbyMosque } from '../../test/fixtures'
import { useNearbyMosques } from './hooks/useNearbyMosques'

function makeWrapper() {
  const client = createQueryClient()
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

describe('useNearbyMosques', () => {
  it('is disabled while coordinates are null', () => {
    const { result } = renderHook(
      () => useNearbyMosques({ coordinates: null, maxDistance: 10000 }),
      { wrapper: makeWrapper() },
    )
    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.data).toBeUndefined()
  })

  it('fetches nearest-first once coordinates exist and preserves order', async () => {
    server.use(
      http.get('*/api/mosques/nearby', () =>
        HttpResponse.json({
          data: [
            makeNearbyMosque({ _id: 'near', distanceKm: 0.3 }),
            makeNearbyMosque({ _id: 'far', distanceKm: 4.8 }),
          ],
        }),
      ),
    )
    const { result } = renderHook(
      () =>
        useNearbyMosques({
          coordinates: { latitude: 33.68, longitude: 73.05 },
          maxDistance: 10000,
        }),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.map((m) => m._id)).toEqual(['near', 'far'])
  })
})
