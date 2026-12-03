import { render, screen } from '@testing-library/react'
import { NearbyDistanceBadge } from './NearbyDistanceBadge'
import { formatNearbyDistance } from '../lib/distance'

describe('formatNearbyDistance', () => {
  it('formats sub-1km distances in metres', () => {
    expect(formatNearbyDistance(0.45, 450)).toBe('450 m away')
  })

  it('formats >=1km distances in kilometres with 2 decimals', () => {
    expect(formatNearbyDistance(3.42, 3420)).toBe('3.42 km away')
  })

  it('handles a zero distance', () => {
    expect(formatNearbyDistance(0, 0)).toBe('0 m away')
  })
})

describe('NearbyDistanceBadge', () => {
  it('renders accessible distance text', () => {
    render(<NearbyDistanceBadge distanceKm={3.42} distanceMeters={3420} />)
    expect(screen.getByText('3.42 km away')).toBeInTheDocument()
  })
})
