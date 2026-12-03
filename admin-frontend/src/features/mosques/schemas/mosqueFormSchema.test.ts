import { describe, expect, it } from 'vitest'
import { mosqueFormSchema } from './mosqueFormSchema'
import type { MosqueFormValues } from './mosqueFormSchema'

/** A fully valid baseline (no madrasa, no image) that individual tests mutate. */
function validValues(overrides: Partial<MosqueFormValues> = {}): MosqueFormValues {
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

/** Collect issue messages for a given dotted path. */
function messagesFor(values: MosqueFormValues, path: string): string[] {
  const result = mosqueFormSchema.safeParse(values)
  if (result.success) return []
  return result.error.issues
    .filter((issue) => issue.path.join('.') === path)
    .map((issue) => issue.message)
}

function pngFile(bytes = 1024): File {
  const file = new File([new Uint8Array(1)], 'photo.png', { type: 'image/png' })
  Object.defineProperty(file, 'size', { value: bytes })
  return file
}

describe('mosqueFormSchema', () => {
  it('accepts a fully valid mosque', () => {
    expect(mosqueFormSchema.safeParse(validValues()).success).toBe(true)
  })

  it('requires the core text fields', () => {
    for (const field of [
      'mosqueName',
      'imamName',
      'address',
      'city',
      'area',
      'contactNumber',
    ] as const) {
      const result = mosqueFormSchema.safeParse(validValues({ [field]: '' }))
      expect(result.success, field).toBe(false)
    }
  })

  it('keeps contactNumber a string (does not coerce to a number)', () => {
    const result = mosqueFormSchema.safeParse(
      validValues({ contactNumber: '+92 300 1234567' }),
    )
    expect(result.success).toBe(true)
    if (result.success) {
      expect(typeof result.data.contactNumber).toBe('string')
      expect(result.data.contactNumber).toBe('+92 300 1234567')
    }
  })

  it('requires all six prayer timings', () => {
    for (const key of [
      'fajr',
      'zuhr',
      'asr',
      'maghrib',
      'isha',
      'jumuah',
    ] as const) {
      const timings = { ...validValues().prayerTimings, [key]: '' }
      const result = mosqueFormSchema.safeParse(
        validValues({ prayerTimings: timings }),
      )
      expect(result.success, key).toBe(false)
    }
  })

  it('rejects a whitespace-only prayer timing', () => {
    const timings = { ...validValues().prayerTimings, asr: '   ' }
    expect(messagesFor(validValues({ prayerTimings: timings }), 'prayerTimings.asr'))
      .not.toHaveLength(0)
  })

  it('requires madrasaName when hasMadrasa is true', () => {
    const result = mosqueFormSchema.safeParse(
      validValues({ hasMadrasa: true, madrasaName: '' }),
    )
    expect(result.success).toBe(false)
    expect(messagesFor(validValues({ hasMadrasa: true, madrasaName: '' }), 'madrasaName'))
      .not.toHaveLength(0)
  })

  it('allows an empty madrasaName when hasMadrasa is false', () => {
    expect(
      mosqueFormSchema.safeParse(
        validValues({ hasMadrasa: false, madrasaName: '' }),
      ).success,
    ).toBe(true)
  })

  it('enforces the latitude range (-90..90)', () => {
    expect(mosqueFormSchema.safeParse(validValues({ latitude: '95' })).success).toBe(false)
    expect(mosqueFormSchema.safeParse(validValues({ latitude: '-95' })).success).toBe(false)
    expect(mosqueFormSchema.safeParse(validValues({ latitude: 'abc' })).success).toBe(false)
    expect(mosqueFormSchema.safeParse(validValues({ latitude: '' })).success).toBe(false)
    expect(mosqueFormSchema.safeParse(validValues({ latitude: '90' })).success).toBe(true)
  })

  it('enforces the longitude range (-180..180)', () => {
    expect(mosqueFormSchema.safeParse(validValues({ longitude: '190' })).success).toBe(false)
    expect(mosqueFormSchema.safeParse(validValues({ longitude: '-190' })).success).toBe(false)
    expect(mosqueFormSchema.safeParse(validValues({ longitude: '180' })).success).toBe(true)
  })

  it('rejects an image with an unsupported MIME type', () => {
    const gif = new File([new Uint8Array(1)], 'anim.gif', { type: 'image/gif' })
    expect(
      messagesFor(validValues({ image: gif }), 'image'),
    ).not.toHaveLength(0)
  })

  it('rejects an image larger than 5 MB', () => {
    const big = pngFile(6 * 1024 * 1024)
    expect(messagesFor(validValues({ image: big }), 'image')).not.toHaveLength(0)
  })

  it('accepts a valid small PNG image', () => {
    expect(mosqueFormSchema.safeParse(validValues({ image: pngFile(1024) })).success).toBe(
      true,
    )
  })
})
