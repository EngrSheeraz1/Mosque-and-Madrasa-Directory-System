import type { ReactElement, ReactNode } from 'react'
import { render } from '@testing-library/react'
import type { RenderResult } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { createQueryClient } from '../app/queryClient'

interface RenderOptions {
  initialEntries?: string[]
  /** Provide a client to observe (e.g. spy on invalidateQueries); else a fresh one. */
  queryClient?: QueryClient
}

/**
 * Render a component tree with the providers the app relies on, minus the Google
 * Maps `APIProvider` (tests never load Maps) and using an in-memory router so
 * navigation is observable without touching the real browser history.
 */
export function renderWithProviders(
  ui: ReactElement,
  { initialEntries = ['/'], queryClient }: RenderOptions = {},
): RenderResult {
  const client = queryClient ?? createQueryClient()

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
      </QueryClientProvider>
    )
  }

  return render(ui, { wrapper: Wrapper })
}
