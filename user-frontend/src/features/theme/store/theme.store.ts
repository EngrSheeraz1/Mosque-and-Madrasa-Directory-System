import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'light' | 'dark'

interface ThemeState {
  theme: Theme
  /** Set an explicit theme and apply it to the document. */
  setTheme: (theme: Theme) => void
  /** Flip between light and dark. */
  toggleTheme: () => void
}

/** localStorage key holding the persisted theme preference. */
export const THEME_STORAGE_KEY = 'mmds-theme'

/**
 * Apply (or remove) the `.dark` class on the document root. Tailwind's dark
 * variant is wired to this class in `index.css`. Guarded for non-DOM contexts.
 */
export function applyThemeClass(theme: Theme): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

/**
 * Global theme store. Per PLAN.md §10.1 Zustand is used ONLY for genuinely
 * global client UI state — here, dark mode. No server/API data ever lives here.
 * The preference is persisted to localStorage and re-applied on rehydration.
 */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      setTheme: (theme) => {
        applyThemeClass(theme)
        set({ theme })
      },
      toggleTheme: () => {
        const next: Theme = get().theme === 'dark' ? 'light' : 'dark'
        applyThemeClass(next)
        set({ theme: next })
      },
    }),
    {
      name: THEME_STORAGE_KEY,
      // Re-apply the root class once the persisted value is read back on load.
      onRehydrateStorage: () => (state) => {
        applyThemeClass(state?.theme ?? 'light')
      },
    },
  ),
)
