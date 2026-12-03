import { QueryClient } from '@tanstack/react-query'

/**
 * Factory so the app and each test can own an isolated QueryClient. Retries are
 * off: a 401 from the session probe should resolve immediately, not be retried.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  })
}
