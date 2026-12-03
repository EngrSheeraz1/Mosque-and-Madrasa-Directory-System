import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { APIProvider } from '@vis.gl/react-google-maps'
import { BrowserRouter } from 'react-router-dom'
import { createQueryClient } from './queryClient'

/**
 * Application providers: TanStack Query + Google Maps + Router.
 *
 * The Google Maps `APIProvider` is wired here as the foundation only — no map or
 * picker is rendered yet (that arrives in a later admin phase). The key comes
 * from VITE_GOOGLE_MAPS_API_KEY; an empty value is tolerated because nothing in
 * the foundation actually loads the Maps script. Tests compose their own,
 * lighter providers and never mount this file, so no real key is required.
 */

const queryClient = createQueryClient()
const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? ''

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <APIProvider apiKey={mapsApiKey}>
        <BrowserRouter>{children}</BrowserRouter>
      </APIProvider>
    </QueryClientProvider>
  )
}
