import { z } from 'zod'

/**
 * Validation for the shared create/edit mosque form (frozen Backend Phase 5).
 *
 * Design notes:
 *  - Every text field is kept as a STRING in the form and trimmed on parse; this
 *    matches the multipart wire format (e.g. `contactNumber` stays a string and
 *    `latitude`/`longitude` are numeric strings) and avoids RHF `valueAsNumber`
 *    NaN pitfalls. Numeric range is enforced by refinement.
 *  - Prayer timings are free text (values like "After Zuhr" are valid) — only
 *    non-empty is required, so no HH:mm format is imposed.
 *  - The image is optional; when present it must be an accepted type ≤ 5 MB.
 *  - `madrasaName` is required only when `hasMadrasa` is true (cross-field rule).
 */

export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export const MAX_IMAGE_MB = 5
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024

const requiredText = (label: string) =>
  z.string().trim().min(1, `${label} is required`)

const timing = (label: string) =>
  z.string().trim().min(1, `${label} time is required`)

const latitude = requiredText('Latitude')
  .refine((v) => Number.isFinite(Number(v)), 'Latitude must be a valid number')
  .refine(
    (v) => Number(v) >= -90 && Number(v) <= 90,
    'Latitude must be between -90 and 90',
  )

const longitude = requiredText('Longitude')
  .refine((v) => Number.isFinite(Number(v)), 'Longitude must be a valid number')
  .refine(
    (v) => Number(v) >= -180 && Number(v) <= 180,
    'Longitude must be between -180 and 180',
  )

const imageFile = z
  .custom<File>((f) => f instanceof File, 'Please choose a valid image file')
  .refine(
    (f) => (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(f.type),
    'Image must be a JPEG, PNG, or WebP file',
  )
  .refine(
    (f) => f.size <= MAX_IMAGE_BYTES,
    `Image must be ${MAX_IMAGE_MB} MB or smaller`,
  )
  .optional()

export const mosqueFormSchema = z
  .object({
    mosqueName: requiredText('Mosque name'),
    imamName: requiredText('Imam name'),
    address: requiredText('Address'),
    city: requiredText('City'),
    area: requiredText('Area'),
    contactNumber: requiredText('Contact number'),
    description: z.string().trim().optional(),
    hasMadrasa: z.boolean(),
    madrasaName: z.string().trim().optional(),
    latitude,
    longitude,
    image: imageFile,
    prayerTimings: z.object({
      fajr: timing('Fajr'),
      zuhr: timing('Zuhr'),
      asr: timing('Asr'),
      maghrib: timing('Maghrib'),
      isha: timing('Isha'),
      jumuah: timing("Jumu'ah"),
    }),
  })
  .refine(
    (data) => !data.hasMadrasa || (data.madrasaName?.trim().length ?? 0) > 0,
    {
      path: ['madrasaName'],
      message: 'Madrasa name is required when a madrasa is available',
    },
  )

export type MosqueFormValues = z.infer<typeof mosqueFormSchema>
