import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import {
  buildGalleryFormData,
  deleteGalleryImage,
  getMosqueGallery,
  uploadGalleryImages,
} from './gallery.api'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { mockGallery } from '../../../test/fixtures'
import type { GalleryUploadItem } from '../types/galleryUpload'

function png(name: string): File {
  return new File([new Uint8Array(1)], name, { type: 'image/png' })
}

function items(...defs: [string, string?][]): GalleryUploadItem[] {
  return defs.map(([name, caption]) => ({ file: png(name), caption }))
}

describe('buildGalleryFormData', () => {
  it('appends mosqueId once', () => {
    const form = buildGalleryFormData({ mosqueId: 'm1', items: items(['a.png']) })
    expect(form.get('mosqueId')).toBe('m1')
  })

  it('appends every file under the repeated field name "images", in order', () => {
    const form = buildGalleryFormData({
      mosqueId: 'm1',
      items: items(['a.png'], ['b.png'], ['c.png']),
    })
    const files = form.getAll('images')
    expect(files).toHaveLength(3)
    expect(files.map((f) => (f as File).name)).toEqual(['a.png', 'b.png', 'c.png'])
  })

  it('serializes captions as an index-aligned JSON array (trimmed, empty→null)', () => {
    const form = buildGalleryFormData({
      mosqueId: 'm1',
      items: items(['a.png', '  Main entrance  '], ['b.png', '  '], ['c.png', 'Prayer hall']),
    })
    expect(JSON.parse(String(form.get('captions')))).toEqual([
      'Main entrance',
      null,
      'Prayer hall',
    ])
  })

  it('omits captions entirely when every caption is empty', () => {
    const form = buildGalleryFormData({
      mosqueId: 'm1',
      items: items(['a.png'], ['b.png', '   '], ['c.png']),
    })
    expect(form.has('captions')).toBe(false)
  })

  it('keeps the captions array the same length as the files (never longer)', () => {
    const form = buildGalleryFormData({
      mosqueId: 'm1',
      items: items(['a.png'], ['b.png'], ['c.png', 'Only last']),
    })
    const captions = JSON.parse(String(form.get('captions')))
    expect(captions).toEqual([null, null, 'Only last'])
    expect(captions.length).toBe(form.getAll('images').length)
  })
})

describe('gallery.api endpoints', () => {
  it('getMosqueGallery GETs /mosques/:id/gallery and unwraps { data }', async () => {
    let path = ''
    server.use(
      http.get(`${API_BASE}/mosques/:id/gallery`, ({ request }) => {
        path = new URL(request.url).pathname
        return HttpResponse.json({ data: mockGallery })
      }),
    )

    const result = await getMosqueGallery('mosque-9')

    expect(path).toBe('/api/mosques/mosque-9/gallery')
    expect(result).toEqual(mockGallery)
  })

  it('uploadGalleryImages POSTs /gallery as multipart (boundary set by the browser)', async () => {
    let path = ''
    let contentType = ''
    let mosqueId: FormDataEntryValue | null = null
    let imageCount = 0
    server.use(
      http.post(`${API_BASE}/gallery`, async ({ request }) => {
        path = new URL(request.url).pathname
        contentType = request.headers.get('content-type') ?? ''
        const form = await request.formData()
        mosqueId = form.get('mosqueId')
        imageCount = form.getAll('images').length
        return HttpResponse.json({ data: mockGallery }, { status: 201 })
      }),
    )

    await uploadGalleryImages({
      mosqueId: 'm1',
      items: items(['a.png'], ['b.png']),
    })

    expect(path).toBe('/api/gallery')
    // The multipart Content-Type is NOT manually forced — the browser/undici
    // sets it and includes a boundary.
    expect(contentType).toMatch(/^multipart\/form-data; boundary=/)
    expect(mosqueId).toBe('m1')
    expect(imageCount).toBe(2)
  })

  it('deleteGalleryImage DELETEs /gallery/:id', async () => {
    let method = ''
    let path = ''
    server.use(
      http.delete(`${API_BASE}/gallery/:id`, ({ request, params }) => {
        method = request.method
        path = String(params.id)
        return HttpResponse.json({ data: { success: true } })
      }),
    )

    await deleteGalleryImage('g-42')

    expect(method).toBe('DELETE')
    expect(path).toBe('g-42')
  })
})
