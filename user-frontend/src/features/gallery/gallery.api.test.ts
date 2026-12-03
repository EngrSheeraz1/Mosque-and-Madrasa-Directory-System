import { http, HttpResponse } from 'msw'
import { server } from '../../test/server'
import { makeGalleryImage } from '../../test/fixtures'
import { getMosqueGallery } from './api/gallery.api'

describe('gallery API', () => {
  it('requests the gallery for the correct mosque id', async () => {
    let path = ''
    server.use(
      http.get('*/api/mosques/:id/gallery', ({ request, params }) => {
        path = new URL(request.url).pathname
        return HttpResponse.json({
          data: [makeGalleryImage({ _id: 'g1', mosqueId: String(params.id) })],
        })
      }),
    )
    const images = await getMosqueGallery('m42')
    expect(path).toBe('/api/mosques/m42/gallery')
    expect(images).toHaveLength(1)
    expect(images[0].mosqueId).toBe('m42')
  })

  it('returns an empty array for a mosque with no images', async () => {
    server.use(
      http.get('*/api/mosques/:id/gallery', () =>
        HttpResponse.json({ data: [] }),
      ),
    )
    await expect(getMosqueGallery('m1')).resolves.toEqual([])
  })

  it('surfaces backend errors as a rejected promise', async () => {
    server.use(
      http.get('*/api/mosques/:id/gallery', () =>
        HttpResponse.json({ message: 'not found' }, { status: 404 }),
      ),
    )
    await expect(getMosqueGallery('missing')).rejects.toThrowError()
  })
})
