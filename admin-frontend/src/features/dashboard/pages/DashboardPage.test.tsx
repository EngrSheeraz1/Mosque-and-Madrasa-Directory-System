import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { DashboardPage } from './DashboardPage'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { mockStats } from '../../../test/fixtures'
import { useAuthStore } from '../../auth/store/auth.store'
import { renderWithProviders } from '../../../test/utils'

describe('DashboardPage', () => {
  it('shows a loading state while stats are pending', () => {
    server.use(
      http.get(`${API_BASE}/admin/stats`, async () => {
        await delay(50)
        return HttpResponse.json({ data: mockStats })
      }),
    )

    renderWithProviders(<DashboardPage />)

    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('displays totalMosques, totalCities and totalMadaris with their labels', async () => {
    renderWithProviders(<DashboardPage />)

    // Labels
    expect(await screen.findByText('Total Mosques')).toBeInTheDocument()
    expect(screen.getByText('Total Cities')).toBeInTheDocument()
    expect(screen.getByText('Total Madaris')).toBeInTheDocument()
    // Values (mockStats = 42 / 7 / 15)
    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('15')).toBeInTheDocument()
  })

  it('displays zero values correctly', async () => {
    server.use(
      http.get(`${API_BASE}/admin/stats`, () =>
        HttpResponse.json({
          data: { totalMosques: 0, totalCities: 0, totalMadaris: 0 },
        }),
      ),
    )

    renderWithProviders(<DashboardPage />)

    await screen.findByText('Total Mosques')
    expect(screen.getAllByText('0')).toHaveLength(3)
  })

  it('renders an error state when the stats request fails', async () => {
    server.use(
      http.get(`${API_BASE}/admin/stats`, () =>
        HttpResponse.json({ message: 'Stats unavailable' }, { status: 500 }),
      ),
    )

    renderWithProviders(<DashboardPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Stats unavailable')
  })

  it('does not store statistics in the Zustand auth store', async () => {
    renderWithProviders(<DashboardPage />)
    await screen.findByText('42')

    const dataKeys = Object.entries(useAuthStore.getState())
      .filter(([, value]) => typeof value !== 'function')
      .map(([key]) => key)
      .sort()
    expect(dataKeys).toEqual(['admin', 'authChecked', 'isAuthenticated'])
  })
})
