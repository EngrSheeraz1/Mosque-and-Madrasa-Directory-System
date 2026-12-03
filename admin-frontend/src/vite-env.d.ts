/// <reference types="vite/client" />
// Phase 13 renders a real Google Map: pull in the google.maps global types
// explicitly (tsconfig `types` is narrowed to vite/client) so map/marker event
// handlers type-check without widening the global type set for the whole app.
/// <reference types="google.maps" />

interface ImportMetaEnv {
  /** Base URL of the backend API, e.g. http://localhost:5000/api */
  readonly VITE_API_URL: string
  /** Browser Google Maps JavaScript API key (public by nature). */
  readonly VITE_GOOGLE_MAPS_API_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
