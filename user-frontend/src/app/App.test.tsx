import { render, screen } from '@testing-library/react'
import { useQueryClient } from '@tanstack/react-query'
import App from './App'
import { AppProviders } from './providers'

describe('App', () => {
  // (1) Application renders.
  it('renders the application shell at the home route', () => {
    render(<App />)
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByTestId('page-home')).toBeInTheDocument()
  })

  // (10) Query provider is available.
  it('provides a TanStack Query client to the tree', () => {
    function Probe() {
      const client = useQueryClient()
      return (
        <span data-testid="probe">{client ? 'has-client' : 'no-client'}</span>
      )
    }

    render(
      <AppProviders>
        <Probe />
      </AppProviders>,
    )

    expect(screen.getByTestId('probe')).toHaveTextContent('has-client')
  })
})
