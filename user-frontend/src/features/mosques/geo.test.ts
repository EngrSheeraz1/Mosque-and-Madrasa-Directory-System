import { coordinatesToLatLng, buildDirectionsUrl } from './lib/geo'

describe('geo helpers', () => {
  it('converts GeoJSON [lng, lat] to { lat, lng } without swapping', () => {
    expect(coordinatesToLatLng([73.0479, 33.6844])).toEqual({
      lat: 33.6844,
      lng: 73.0479,
    })
  })

  it('builds a directions URL with destination=lat,lng', () => {
    expect(buildDirectionsUrl([73.0479, 33.6844])).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=33.6844,73.0479',
    )
  })
})
