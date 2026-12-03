import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import type { RenderResult } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { MapsProvider } from '../app/providers'
import { createQueryClient } from '../app/queryClient'

interface RenderWithProvidersOptions {
  /** Initial history entry for the in-memory router. */
  route?: string
}

/**
 * Render `ui` wrapped in the same providers the app uses (TanStack Query +
 * test-safe Google Maps), but with a `MemoryRouter` so navigation can start
 * from any route. A fresh QueryClient is created per render to isolate tests.
 */
export function renderWithProviders(
  ui: ReactElement,
  { route = '/' }: RenderWithProvidersOptions = {},
): RenderResult {
  const client = createQueryClient()
  return render(
    <QueryClientProvider client={client}>
      <MapsProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </MapsProvider>
    </QueryClientProvider>,
  )
}
