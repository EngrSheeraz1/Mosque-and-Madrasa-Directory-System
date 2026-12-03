import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { cleanup } from '@testing-library/react'
import { server } from './server'

// Start the MSW server before the suite. `onUnhandledRequest: 'error'` fails
// loudly if any test unexpectedly hits the network — the Phase 8 shell makes
// no requests, so nothing should reach here.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))

afterEach(() => {
  cleanup()
  server.resetHandlers()
})

afterAll(() => server.close())
