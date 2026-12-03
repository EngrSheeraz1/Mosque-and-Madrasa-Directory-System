import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { APIProvider } from '@vis.gl/react-google-maps'
import { queryClient } from './queryClient'
import { useThemeStore, applyThemeClass } from '../features/theme'
import { GOOGLE_MAPS_API_KEY, hasGoogleMapsKey } from '../shared/lib/env'

/**
 * Google Maps provider that is safe when the API key is absent.
 *
 * When `VITE_GOOGLE_MAPS_API_KEY` is missing (e.g. during tests, or before a
 * developer configures `.env`) we render children WITHOUT mounting the
 * `APIProvider` — so no Maps script is injected and nothing crashes — and emit
 * a one-line development warning. We never invent a placeholder key. Individual
 * map components (e.g. MosqueMap) render their own fallback in this case.
 */
export function MapsProvider({ children }: { children: ReactNode }) {
  if (!hasGoogleMapsKey) {
    if (import.meta.env.DEV && import.meta.env.MODE !== 'test') {
      console.warn(
        '[maps] VITE_GOOGLE_MAPS_API_KEY is not set — map features are disabled until it is provided in .env.',
      )
    }
    return <>{children}</>
  }
  return <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>{children}</APIProvider>
}

/**
 * Applies the persisted theme to the document on mount and whenever it changes.
 * The store also applies the class on its own writes/rehydration; this makes
 * initialization explicit at the provider level (PLAN.md Phase 8).
 */
function ThemeInitializer() {
  const theme = useThemeStore((state) => state.theme)
  useEffect(() => {
    applyThemeClass(theme)
  }, [theme])
  return null
}

/**
 * Application providers composed for the running app: TanStack Query, the
 * (test-safe) Google Maps provider, theme initialization, and the router.
 *
 * Note: tests deliberately do NOT use this wrapper — they compose the same
 * providers around a `MemoryRouter` (see src/test/utils.tsx) so navigation can
 * be driven from an arbitrary initial route.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <MapsProvider>
        <ThemeInitializer />
        <BrowserRouter>{children}</BrowserRouter>
      </MapsProvider>
    </QueryClientProvider>
  )
}
