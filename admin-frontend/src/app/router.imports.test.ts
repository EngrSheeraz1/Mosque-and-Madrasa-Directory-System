import { describe, expect, it } from 'vitest'
// Import the raw source text (Vite `?raw`) so we can assert on how the app wires
// auth — no Node fs/types needed, keeping this browser-target compilation clean.
import routerSrc from './router.tsx?raw'
import appSrc from './App.tsx?raw'

// Deep imports into another feature's internals are forbidden (§3.4). Auth must
// be consumed through its public barrel `features/auth`.
const DEEP_AUTH_IMPORT =
  /features\/auth\/(components|hooks|pages|store|api|schemas|types)/

describe('app consumes auth through its public API (Test 20)', () => {
  it('router.tsx imports auth from the feature barrel', () => {
    expect(routerSrc).toMatch(/from ['"]\.\.\/features\/auth['"]/)
  })

  it('router.tsx does not deep-import auth internals', () => {
    expect(routerSrc).not.toMatch(DEEP_AUTH_IMPORT)
  })

  it('App.tsx imports auth from the feature barrel', () => {
    expect(appSrc).toMatch(/from ['"]\.\.\/features\/auth['"]/)
  })

  it('App.tsx does not deep-import auth internals', () => {
    expect(appSrc).not.toMatch(DEEP_AUTH_IMPORT)
  })
})
