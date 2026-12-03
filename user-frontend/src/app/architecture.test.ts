import * as mosques from '../features/mosques'
import * as nearby from '../features/nearby'
import routerSource from './router.tsx?raw'

// Load every shared source file as a raw string (Vite ?raw imports) so we can
// assert on import statements without needing Node's fs/path in the browser-
// typed app project.
const sharedSources = import.meta.glob('../shared/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const featureSources = import.meta.glob('../features/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** Non-test source files belonging to a given feature. */
function featureEntries(feature: string): Array<[string, string]> {
  return Object.entries(featureSources).filter(
    ([file]) => file.includes(`/features/${feature}/`) && !file.includes('.test.'),
  )
}

describe('feature-based architecture boundaries (PLAN.md §3.4)', () => {
  // (11) Feature routes are imported through public feature exports.
  it('imports feature routes through their public barrels, not deep paths', () => {
    expect(routerSource).toMatch(/from '\.\.\/features\/mosques'/)
    expect(routerSource).toMatch(/from '\.\.\/features\/nearby'/)
    // No deep imports into another feature's internals.
    expect(routerSource).not.toMatch(
      /features\/mosques\/(pages|components|hooks|api|store|schemas|types)/,
    )
    expect(routerSource).not.toMatch(
      /features\/nearby\/(pages|components|hooks|api|store|schemas|types)/,
    )
  })

  it('exposes feature pages via their public barrels', () => {
    expect(typeof mosques.HomePage).toBe('function')
    expect(typeof mosques.AllMosquesPage).toBe('function')
    expect(typeof mosques.MosqueDetailsPage).toBe('function')
    expect(typeof nearby.NearbyMosquesPage).toBe('function')
  })

  // (12) Shared code does not import feature internals.
  it('never imports a feature from within shared/', () => {
    const entries = Object.entries(sharedSources)
    expect(entries.length).toBeGreaterThan(0)

    for (const [file, src] of entries) {
      expect(
        /from\s+['"][^'"]*\/features\//.test(src),
        `${file} must not import from a feature`,
      ).toBe(false)
      expect(
        /from\s+['"]\.\.?\/features\b/.test(src),
        `${file} must not import from a feature`,
      ).toBe(false)
    }
  })

  // Server/API data must live in TanStack Query, never Zustand (theme is the
  // only Zustand store; PLAN.md §10.1).
  it('keeps server data out of Zustand in data features', () => {
    for (const feature of ['mosques', 'gallery', 'nearby']) {
      const entries = featureEntries(feature)
      expect(entries.length).toBeGreaterThan(0)
      for (const [file, src] of entries) {
        expect(
          /from\s+['"]zustand['"]/.test(src),
          `${file} must not use Zustand for server data`,
        ).toBe(false)
      }
    }
  })

  // Cross-feature usage must go through the other feature's public barrel.
  it('never deep-imports another feature from mosques', () => {
    for (const [file, src] of featureEntries('mosques')) {
      expect(
        /\.\.\/(nearby|gallery)\/(components|hooks|pages|api|store|schemas|types|lib)\//.test(
          src,
        ),
        `${file} must import other features via their public index.ts`,
      ).toBe(false)
    }
  })

  it('never deep-imports another feature from nearby', () => {
    for (const [file, src] of featureEntries('nearby')) {
      expect(
        /\.\.\/(mosques|gallery)\/(components|hooks|pages|api|store|schemas|types|lib)\//.test(
          src,
        ),
        `${file} must import other features via their public index.ts`,
      ).toBe(false)
    }
  })
})
