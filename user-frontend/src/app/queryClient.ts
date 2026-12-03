import { QueryClient } from '@tanstack/react-query'

/**
 * Factory for a QueryClient with app defaults. A factory (not just a singleton)
 * lets tests create an isolated client per render so cache never leaks between
 * tests.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 30_000,
      },
    },
  })
}

/** The application-wide QueryClient used by the running app. */
export const queryClient = createQueryClient()
