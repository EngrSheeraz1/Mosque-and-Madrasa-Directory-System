import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MapPicker } from './MapPicker'

// Google Maps cannot run in jsdom, so replace the library with light fakes:
//  - <Map> exposes a button that fires onClick with a fixed latLng
//  - <Marker> reflects its position via data attributes
//  - useMap() returns null (RecenterController tolerates it)
vi.mock('@vis.gl/react-google-maps', () => ({
  Map: ({
    children,
    onClick,
  }: {
    children?: ReactNode
    onClick?: (event: { detail: { latLng: { lat: number; lng: number } } }) => void
  }) => (
    <div data-testid="map">
      <button
        type="button"
        data-testid="map-click"
        onClick={() => onClick?.({ detail: { latLng: { lat: 24.86, lng: 67.01 } } })}
      >
        simulate map click
      </button>
      {children}
    </div>
  ),
  Marker: ({ position }: { position?: { lat: number; lng: number } }) => (
    <div
      data-testid="marker"
      data-lat={position ? String(position.lat) : ''}
      data-lng={position ? String(position.lng) : ''}
    />
  ),
  useMap: () => null,
}))

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('MapPicker (with an API key)', () => {
  it('reports the clicked coordinates through onChange', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<MapPicker latitude={null} longitude={null} onChange={onChange} />)

    await user.click(screen.getByTestId('map-click'))

    expect(onChange).toHaveBeenCalledWith({ lat: 24.86, lng: 67.01 })
  })

  it('places the marker at { lat, lng } from the current coordinates', () => {
    render(<MapPicker latitude={33.7} longitude={73.06} onChange={vi.fn()} />)

    const marker = screen.getByTestId('marker')
    expect(marker).toHaveAttribute('data-lat', '33.7')
    expect(marker).toHaveAttribute('data-lng', '73.06')
  })

  it('moves the marker when the coordinates change (manual input path)', () => {
    const { rerender } = render(
      <MapPicker latitude={33.7} longitude={73.06} onChange={vi.fn()} />,
    )
    expect(screen.getByTestId('marker')).toHaveAttribute('data-lat', '33.7')

    rerender(<MapPicker latitude={24.86} longitude={67.01} onChange={vi.fn()} />)
    expect(screen.getByTestId('marker')).toHaveAttribute('data-lat', '24.86')
    expect(screen.getByTestId('marker')).toHaveAttribute('data-lng', '67.01')
  })

  it('does not render a marker when coordinates are unset', () => {
    render(<MapPicker latitude={null} longitude={null} onChange={vi.fn()} />)
    expect(screen.queryByTestId('marker')).not.toBeInTheDocument()
  })
})

describe('MapPicker (no API key)', () => {
  it('shows a fallback notice and no map, keeping manual entry viable', () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '')
    render(<MapPicker latitude={null} longitude={null} onChange={vi.fn()} />)

    expect(screen.getByRole('note')).toHaveTextContent(/map unavailable/i)
    expect(screen.queryByTestId('map')).not.toBeInTheDocument()
  })
})
