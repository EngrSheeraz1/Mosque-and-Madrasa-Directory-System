import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import {
  buildMosqueFormData,
  deleteMosque,
  getMosques,
} from './mosques.api'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { mockMosques } from '../../../test/fixtures'
import type { MosqueFormValues } from '../types/mosqueForm'

function paramsOf(url: string): Record<string, string> {
  return Object.fromEntries(new URL(url).searchParams.entries())
}

function formValues(overrides: Partial<MosqueFormValues> = {}): MosqueFormValues {
  return {
    mosqueName: 'Test Mosque',
    imamName: 'Imam Test',
    address: '123 Test Street',
    city: 'Karachi',
    area: 'Clifton',
    contactNumber: '+92 300 1234567',
    description: '',
    hasMadrasa: false,
    madrasaName: '',
    latitude: '24.86',
    longitude: '67.01',
    image: undefined,
    prayerTimings: {
      fajr: '05:00',
      zuhr: '13:00',
      asr: '16:30',
      maghrib: '18:45',
      isha: '20:00',
      jumuah: '13:30',
    },
    ...overrides,
  }
}

describe('mosques.api', () => {
  it('getMosques sends page, limit=12 and sort=latest, omitting empty filters', async () => {
    let captured: Record<string, string> = {}
    server.use(
      http.get(`${API_BASE}/mosques`, ({ request }) => {
        captured = paramsOf(request.url)
        return HttpResponse.json({
          data: mockMosques,
          meta: { page: 1, limit: 12, total: mockMosques.length, totalPages: 1 },
        })
      }),
    )

    await getMosques({ page: 1 })

    expect(captured).toEqual({ page: '1', limit: '12', sort: 'latest' })
  })

  it('getMosques forwards q/city/area when provided', async () => {
    let captured: Record<string, string> = {}
    server.use(
      http.get(`${API_BASE}/mosques`, ({ request }) => {
        captured = paramsOf(request.url)
        return HttpResponse.json({
          data: [],
          meta: { page: 2, limit: 12, total: 0, totalPages: 0 },
        })
      }),
    )

    await getMosques({ page: 2, q: 'noor', city: 'Lahore', area: 'Gulberg' })

    expect(captured).toEqual({
      page: '2',
      limit: '12',
      sort: 'latest',
      q: 'noor',
      city: 'Lahore',
      area: 'Gulberg',
    })
  })

  it('deleteMosque issues DELETE to /mosques/:id', async () => {
    let method = ''
    let path = ''
    server.use(
      http.delete(`${API_BASE}/mosques/:id`, ({ request, params }) => {
        method = request.method
        path = String(params.id)
        return HttpResponse.json({ data: { success: true } })
      }),
    )

    await deleteMosque('abc123')

    expect(method).toBe('DELETE')
    expect(path).toBe('abc123')
  })
})

describe('buildMosqueFormData', () => {
  it('serializes hasMadrasa as the exact string "false"', () => {
    const form = buildMosqueFormData(formValues({ hasMadrasa: false }))
    expect(form.get('hasMadrasa')).toBe('false')
  })

  it('serializes hasMadrasa as the exact string "true"', () => {
    const form = buildMosqueFormData(
      formValues({ hasMadrasa: true, madrasaName: 'Al-Noor' }),
    )
    expect(form.get('hasMadrasa')).toBe('true')
  })

  it('serializes prayerTimings as a single JSON string', () => {
    const form = buildMosqueFormData(formValues())
    const raw = form.get('prayerTimings')
    expect(typeof raw).toBe('string')
    expect(JSON.parse(String(raw))).toEqual({
      fajr: '05:00',
      zuhr: '13:00',
      asr: '16:30',
      maghrib: '18:45',
      isha: '20:00',
      jumuah: '13:30',
    })
    // Exactly one prayerTimings entry — not one field per timing.
    expect(form.getAll('prayerTimings')).toHaveLength(1)
  })

  it('serializes latitude and longitude as strings without swapping them', () => {
    const form = buildMosqueFormData(
      formValues({ latitude: '24.86', longitude: '67.01' }),
    )
    expect(form.get('latitude')).toBe('24.86')
    expect(form.get('longitude')).toBe('67.01')
  })

  it('appends the image only when a new File is provided', () => {
    const withoutImage = buildMosqueFormData(formValues({ image: undefined }))
    expect(withoutImage.has('image')).toBe(false)

    const file = new File([new Uint8Array(1)], 'photo.png', {
      type: 'image/png',
    })
    const withImage = buildMosqueFormData(formValues({ image: file }))
    expect(withImage.get('image')).toBeInstanceOf(File)
  })

  it('omits description when it is empty', () => {
    expect(buildMosqueFormData(formValues({ description: '' })).has('description')).toBe(
      false,
    )
    expect(
      buildMosqueFormData(formValues({ description: 'A mosque' })).get('description'),
    ).toBe('A mosque')
  })

  it('omits madrasaName when hasMadrasa is false', () => {
    const form = buildMosqueFormData(
      formValues({ hasMadrasa: false, madrasaName: 'Should be dropped' }),
    )
    expect(form.has('madrasaName')).toBe(false)
  })

  it('includes madrasaName when hasMadrasa is true', () => {
    const form = buildMosqueFormData(
      formValues({ hasMadrasa: true, madrasaName: 'Al-Noor' }),
    )
    expect(form.get('madrasaName')).toBe('Al-Noor')
  })

  it('does not append an image on edit when no new file is selected', () => {
    // Simulates an edit submit that keeps the existing image (image stays undefined).
    const form = buildMosqueFormData(formValues({ image: undefined }))
    expect(form.has('image')).toBe(false)
  })
})
