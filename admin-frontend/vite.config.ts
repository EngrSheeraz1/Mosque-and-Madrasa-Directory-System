import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Admin panel runs on 5174 (PLAN §1.3); backend CORS whitelists this origin.
  server: { port: 5174 },
  preview: { port: 5174 },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: './src/test/setup.ts',
    css: false,
    // Tests never hit a real backend or a real Google Maps key. The axios
    // instance falls back to this same URL, and MSW answers it (see src/test).
    env: {
      VITE_API_URL: 'http://localhost:5000/api',
      VITE_GOOGLE_MAPS_API_KEY: 'test-maps-key',
    },
  },
})
