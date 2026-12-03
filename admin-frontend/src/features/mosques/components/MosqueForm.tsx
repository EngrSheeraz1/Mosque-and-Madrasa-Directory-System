import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import type { UseFormRegisterReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { mosqueFormSchema } from '../schemas/mosqueFormSchema'
import type { MosqueFormValues } from '../types/mosqueForm'
import { ImageUpload } from './ImageUpload'
import { MapPicker } from './MapPicker'
import { PrayerTimingsFields } from './PrayerTimingsFields'

export interface MosqueFormProps {
  mode: 'create' | 'edit'
  defaultValues: MosqueFormValues
  /** Edit mode: current backend image URL, previewed until a replacement. */
  existingImageUrl?: string
  submitting: boolean
  /** Backend `{ message }` to show as a form-level banner. */
  serverError?: string
  /** Best-effort per-field backend errors (dotted paths → message). */
  serverFieldErrors?: Record<string, string>
  onSubmit: (values: MosqueFormValues) => void
}

const inputClass =
  'w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100'
const labelClass = 'text-sm font-medium text-slate-700 dark:text-slate-200'
const legendClass =
  'text-base font-semibold text-slate-900 dark:text-slate-100'
const fieldsetClass =
  'flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900'

interface TextFieldProps {
  id: string
  label: string
  registration: UseFormRegisterReturn
  required?: boolean
  error?: string
  type?: string
  placeholder?: string
  disabled?: boolean
  className?: string
}

function TextField({
  id,
  label,
  registration,
  required = false,
  error,
  type = 'text',
  placeholder,
  disabled = false,
  className,
}: TextFieldProps) {
  const errorId = `${id}-error`
  return (
    <div className={`flex flex-col gap-1 ${className ?? ''}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
        {required ? <span className="text-red-600"> *</span> : null}
      </label>
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={inputClass}
        {...registration}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/**
 * Shared create/edit mosque form (React Hook Form + Zod). One canonical source
 * of state for every field, including the map coordinates — the latitude and
 * longitude inputs and the MapPicker both read/write the same RHF fields, so the
 * marker and the inputs never disagree.
 */
export function MosqueForm({
  mode,
  defaultValues,
  existingImageUrl,
  submitting,
  serverError,
  serverFieldErrors,
  onSubmit,
}: MosqueFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<MosqueFormValues>({
    resolver: zodResolver(mosqueFormSchema),
    defaultValues,
    mode: 'onSubmit',
  })

  // Surface backend field errors without wiping the user's entered values.
  useEffect(() => {
    if (!serverFieldErrors) return
    for (const [field, message] of Object.entries(serverFieldErrors)) {
      setError(field as Parameters<typeof setError>[0], {
        type: 'server',
        message,
      })
    }
  }, [serverFieldErrors, setError])

  const hasMadrasaField = register('hasMadrasa')
  const hasMadrasa = watch('hasMadrasa')

  const latRaw = watch('latitude')
  const lngRaw = watch('longitude')
  const latNum = latRaw?.trim() ? Number(latRaw) : Number.NaN
  const lngNum = lngRaw?.trim() ? Number(lngRaw) : Number.NaN
  const lat = Number.isFinite(latNum) ? latNum : null
  const lng = Number.isFinite(lngNum) ? lngNum : null

  const imageValue = watch('image')

  function submit(values: MosqueFormValues) {
    if (submitting) return
    onSubmit(values)
  }

  const submitLabel = mode === 'create' ? 'Create mosque' : 'Save changes'
  const submitPendingLabel = mode === 'create' ? 'Creating…' : 'Saving…'

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-6">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Fields marked <span className="text-red-600">*</span> are required.
      </p>

      {serverError ? (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
        >
          {serverError}
        </p>
      ) : null}

      {/* Mosque information */}
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>Mosque information</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            id="mosqueName"
            label="Mosque name"
            required
            disabled={submitting}
            error={errors.mosqueName?.message}
            registration={register('mosqueName')}
          />
          <TextField
            id="imamName"
            label="Imam name"
            required
            disabled={submitting}
            error={errors.imamName?.message}
            registration={register('imamName')}
          />
          <TextField
            id="address"
            label="Address"
            required
            disabled={submitting}
            error={errors.address?.message}
            registration={register('address')}
            className="sm:col-span-2"
          />
          <TextField
            id="city"
            label="City"
            required
            disabled={submitting}
            error={errors.city?.message}
            registration={register('city')}
          />
          <TextField
            id="area"
            label="Area"
            required
            disabled={submitting}
            error={errors.area?.message}
            registration={register('area')}
          />
          <TextField
            id="contactNumber"
            label="Contact number"
            required
            disabled={submitting}
            placeholder="e.g. +92 300 1234567"
            error={errors.contactNumber?.message}
            registration={register('contactNumber')}
          />
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="description" className={labelClass}>
              Description{' '}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="description"
              rows={3}
              disabled={submitting}
              className={inputClass}
              {...register('description')}
            />
          </div>
        </div>
      </fieldset>

      {/* Madrasa */}
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>Madrasa</legend>
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <input
            id="hasMadrasa"
            type="checkbox"
            disabled={submitting}
            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            {...hasMadrasaField}
            onChange={(event) => {
              hasMadrasaField.onChange(event)
              if (!event.target.checked) {
                setValue('madrasaName', '', { shouldValidate: true })
              }
            }}
          />
          This mosque has a madrasa
        </label>
        {hasMadrasa ? (
          <TextField
            id="madrasaName"
            label="Madrasa name"
            required
            disabled={submitting}
            error={errors.madrasaName?.message}
            registration={register('madrasaName')}
            className="sm:max-w-md"
          />
        ) : null}
      </fieldset>

      {/* Prayer timings */}
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>Prayer timings</legend>
        <PrayerTimingsFields
          register={register}
          errors={errors.prayerTimings}
          disabled={submitting}
        />
      </fieldset>

      {/* Location */}
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>Location</legend>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Click the map to set the location, or enter coordinates manually.
          Coordinates are stored as [longitude, latitude].
        </p>
        <MapPicker
          latitude={lat}
          longitude={lng}
          disabled={submitting}
          onChange={({ lat: nextLat, lng: nextLng }) => {
            setValue('latitude', String(nextLat), {
              shouldValidate: true,
              shouldDirty: true,
            })
            setValue('longitude', String(nextLng), {
              shouldValidate: true,
              shouldDirty: true,
            })
          }}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            id="latitude"
            label="Latitude"
            required
            disabled={submitting}
            placeholder="-90 to 90"
            error={errors.latitude?.message}
            registration={register('latitude')}
          />
          <TextField
            id="longitude"
            label="Longitude"
            required
            disabled={submitting}
            placeholder="-180 to 180"
            error={errors.longitude?.message}
            registration={register('longitude')}
          />
        </div>
      </fieldset>

      {/* Image */}
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>Image</legend>
        <ImageUpload
          value={imageValue}
          existingImageUrl={existingImageUrl}
          error={errors.image?.message}
          disabled={submitting}
          onChange={(file) =>
            setValue('image', file, { shouldValidate: true })
          }
        />
      </fieldset>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? submitPendingLabel : submitLabel}
        </button>
      </div>
    </form>
  )
}
