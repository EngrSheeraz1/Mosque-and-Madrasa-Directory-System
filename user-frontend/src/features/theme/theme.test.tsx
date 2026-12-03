import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DarkModeToggle, useThemeStore, THEME_STORAGE_KEY } from './index'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.classList.remove('dark')
  useThemeStore.setState({ theme: 'light' })
})

describe('theme', () => {
  // (8) Dark-mode toggle changes the root theme class.
  it('toggles the `.dark` class on the document root', async () => {
    const user = userEvent.setup()
    render(<DarkModeToggle />)

    expect(document.documentElement.classList.contains('dark')).toBe(false)

    await user.click(screen.getByRole('button', { name: /dark mode/i }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    await user.click(screen.getByRole('button', { name: /light mode/i }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  // (9) Theme preference persists.
  it('persists the selected theme to localStorage', async () => {
    const user = userEvent.setup()
    render(<DarkModeToggle />)

    await user.click(screen.getByRole('button', { name: /dark mode/i }))

    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    expect(raw).not.toBeNull()
    const stored = JSON.parse(raw as string) as { state: { theme: string } }
    expect(stored.state.theme).toBe('dark')
  })
})
