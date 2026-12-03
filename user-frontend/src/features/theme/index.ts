// Public API of the `theme` feature. Other layers import ONLY from here
// (PLAN.md §3.4) — never from internal files.
export { DarkModeToggle } from './components/DarkModeToggle'
export { useThemeStore, applyThemeClass, THEME_STORAGE_KEY } from './store/theme.store'
export type { Theme } from './store/theme.store'
