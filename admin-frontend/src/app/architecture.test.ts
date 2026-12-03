import { describe, expect, it } from 'vitest'

// Load source as raw text so we can assert on how modules import each other.
// NOTE: import.meta.glob is statically analysed by Vite — options must be an
// inline object literal (not a variable), or the glob transform fails.
const sharedFiles = import.meta.glob(
  ['/src/shared/**/*.ts', '/src/shared/**/*.tsx'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>
const appFiles = import.meta.glob(
  ['/src/app/**/*.ts', '/src/app/**/*.tsx'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>
const allFiles = import.meta.glob(
  ['/src/**/*.ts', '/src/**/*.tsx'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>

const isSource = (path: string) =>
  !path.includes('.test.') && !path.startsWith('/src/test/')

describe('architecture & dependency rules (Phase 14)', () => {
  it('shared never imports feature code', () => {
    for (const [path, content] of Object.entries(sharedFiles)) {
      if (!isSource(path)) continue
      expect(content, path).not.toMatch(/from ['"][^'"]*features\//)
    }
  })

  it('app imports features only through their public barrels (no deep imports)', () => {
    for (const [path, content] of Object.entries(appFiles)) {
      if (!isSource(path)) continue
      expect(content, path).not.toMatch(/features\/[a-z-]+\/[a-zA-Z]/)
    }
  })

  it('only the auth feature holds a Zustand store (no mosque/stats state in Zustand)', () => {
    const zustandImporters = Object.entries(allFiles)
      .filter(([path]) => isSource(path))
      .filter(([, content]) => /from ['"]zustand['"]/.test(content))
      .map(([path]) => path)
      .sort()
    expect(zustandImporters).toEqual([
      '/src/features/auth/store/auth.store.ts',
    ])
  })

  it('implements Phase 13 CRUD (create/edit/view forms) inside the mosques feature', () => {
    const paths = Object.keys(allFiles)
    expect(paths.some((p) => /MosqueCreatePage/.test(p))).toBe(true)
    expect(paths.some((p) => /MosqueEditPage/.test(p))).toBe(true)
    expect(paths.some((p) => /MosqueViewPage/.test(p))).toBe(true)
    expect(paths.some((p) => /MosqueForm/.test(p))).toBe(true)
    expect(paths.some((p) => /MapPicker/.test(p))).toBe(true)
    expect(paths.some((p) => /ImageUpload/.test(p))).toBe(true)
    // All Phase 13 files live under the mosques feature — nothing leaks elsewhere.
    for (const marker of [
      'MosqueForm',
      'MapPicker',
      'ImageUpload',
      'MosqueCreatePage',
      'MosqueEditPage',
      'MosqueViewPage',
    ]) {
      for (const p of paths.filter((path) => path.includes(marker))) {
        expect(p.startsWith('/src/features/mosques/'), p).toBe(true)
      }
    }
  })

  it('implements Phase 14 gallery management inside the gallery feature', () => {
    const paths = Object.keys(allFiles)
    expect(paths.some((p) => /GalleryManagePage/.test(p))).toBe(true)
    expect(paths.some((p) => /GalleryUploader/.test(p))).toBe(true)
    expect(paths.some((p) => /GalleryManager\.tsx/.test(p))).toBe(true)
    // Every gallery artifact lives under the gallery feature.
    for (const marker of [
      'GalleryManagePage',
      'GalleryUploader',
      'GalleryManager',
      'GalleryImageCard',
      'SelectedImageRow',
    ]) {
      for (const p of paths.filter((path) => path.includes(marker))) {
        expect(p.startsWith('/src/features/gallery/'), p).toBe(true)
      }
    }
  })

  it('gallery imports the mosques feature only through its public barrel', () => {
    for (const [path, content] of Object.entries(allFiles)) {
      if (!path.startsWith('/src/features/gallery/') || !isSource(path)) continue
      // Allowed: `from '../../mosques'`. Forbidden: a deep path into internals.
      expect(content, path).not.toMatch(/from ['"][^'"]*\/mosques\/[^'"]+['"]/)
    }
  })

  it('does not add Phase 15 features (only auth, dashboard, mosques, gallery exist)', () => {
    const featureDirs = new Set(
      Object.keys(allFiles)
        .map((p) => /^\/src\/features\/([^/]+)\//.exec(p)?.[1])
        .filter((name): name is string => Boolean(name)),
    )
    expect([...featureDirs].sort()).toEqual([
      'auth',
      'dashboard',
      'gallery',
      'mosques',
    ])
  })
})
