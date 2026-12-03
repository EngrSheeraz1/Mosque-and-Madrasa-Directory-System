/// <reference types="vite/client" />

// Typed access to the Phase 8 environment variables (see .env.example).
interface ImportMetaEnv {
  /** Base URL of the backend API, e.g. http://localhost:5000/api */
  readonly VITE_API_URL?: string
  /** Google Maps JavaScript API browser key (public by nature; referrer-restrict in prod). */
  readonly VITE_GOOGLE_MAPS_API_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
