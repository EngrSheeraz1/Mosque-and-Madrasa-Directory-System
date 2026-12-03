import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { cleanup } from '@testing-library/react'
import { server } from './server'
import { useAuthStore } from '../features/auth/store/auth.store'
import { setUnauthorizedHandler } from '../shared/lib/axios'

// jsdom doesn't implement object URLs; ImageUpload previews rely on them. Provide
// minimal stubs so preview creation/cleanup works (and can be spied) in tests.
if (typeof URL.createObjectURL !== 'function') {
  URL.createObjectURL = () => 'blob:mock-object-url'
}
if (typeof URL.revokeObjectURL !== 'function') {
  URL.revokeObjectURL = () => {}
}

// Fail loudly on any request the mocks do not explicitly handle.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))

afterEach(() => {
  server.resetHandlers()
  cleanup()
  // Reset all cross-test global state so tests stay independent.
  useAuthStore.getState().reset()
  setUnauthorizedHandler(null)
})

afterAll(() => server.close())
