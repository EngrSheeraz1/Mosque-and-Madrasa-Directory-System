import type { ReactNode } from 'react'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { createQueryClient } from '../../app/queryClient'
import { server } from '../../test/server'
import { makeMosque } from '../../test/fixtures'
import { useMosque } from './hooks/useMosque'

function makeWrapper() {
  const client = createQueryClient()
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

describe('useMosque id gating', () => {
  it('does not fetch when no id is provided', () => {
    const { result } = renderHook(() => useMosque(undefined), {
      wrapper: makeWrapper(),
    })
    // Disabled queries stay idle and never resolve data.
    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.data).toBeUndefined()
  })

  it('fetches once a valid id is provided', async () => {
    server.use(
      http.get('*/api/mosques/abc', () =>
        HttpResponse.json({ data: makeMosque({ _id: 'abc' }) }),
      ),
    )
    const { result } = renderHook(() => useMosque('abc'), {
      wrapper: makeWrapper(),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?._id).toBe('abc')
  })
})
