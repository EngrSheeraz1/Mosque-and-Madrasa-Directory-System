import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderWithProviders } from '../test/utils'
import { server } from '../test/server'
import { makeMosque } from '../test/fixtures'
import { AppRoutes } from './router'

describe('routing', () => {
  // (2) Home placeholder route renders.
  it('renders the Home placeholder at /', () => {
    renderWithProviders(<AppRoutes />, { route: '/' })
    expect(screen.getByTestId('page-home')).toBeInTheDocument()
  })

  // (3) All Mosques placeholder route renders.
  it('renders the All Mosques placeholder at /mosques', () => {
    renderWithProviders(<AppRoutes />, { route: '/mosques' })
    expect(screen.getByTestId('page-mosques')).toBeInTheDocument()
  })

  // (4) Nearby placeholder route renders.
  it('renders the Nearby placeholder at /nearby', () => {
    renderWithProviders(<AppRoutes />, { route: '/nearby' })
    expect(screen.getByTestId('page-nearby')).toBeInTheDocument()
  })

  it('renders the mosque details page for a valid :id', async () => {
    server.use(
      http.get('*/api/mosques/abc123', () =>
        HttpResponse.json({
          data: makeMosque({ _id: 'abc123', mosqueName: 'Test Jamia Mosque' }),
        }),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/mosques/abc123' })
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Test Jamia Mosque',
      }),
    ).toBeInTheDocument()
  })

  // (5) Unknown route renders 404.
  it('renders the 404 page for an unknown route', () => {
    renderWithProviders(<AppRoutes />, { route: '/no-such-page' })
    expect(screen.getByTestId('page-not-found')).toBeInTheDocument()
  })

  // (6) Navbar links navigate correctly.
  it('navigates between pages via the navbar links', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/' })
    expect(screen.getByTestId('page-home')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'All Mosques' }))
    expect(screen.getByTestId('page-mosques')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Nearby Mosques' }))
    expect(screen.getByTestId('page-nearby')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Home' }))
    expect(screen.getByTestId('page-home')).toBeInTheDocument()
  })

  // (7) Layout contains navbar, main content, and footer.
  it('renders the navbar, main content, and footer landmarks', () => {
    renderWithProviders(<AppRoutes />, { route: '/' })
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(
      screen.getByRole('navigation', { name: 'Main' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })
})
