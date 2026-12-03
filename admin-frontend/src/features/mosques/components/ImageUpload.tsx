import { useEffect, useRef, useState } from 'react'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_IMAGE_MB,
} from '../schemas/mosqueFormSchema'

export interface ImageUploadProps {
  /** The newly selected file (from RHF); undefined when none is chosen. */
  value?: File
  /** Existing backend image URL to show in edit mode until a new file is picked. */
  existingImageUrl?: string
  /** Field error message (validation) to announce. */
  error?: string
  disabled?: boolean
  onChange: (file: File | undefined) => void
  id?: string
}

/**
 * Optional mosque image picker.
 *  - Accepts JPEG/PNG/WebP; hard limits are enforced by the form schema too.
 *  - Previews a newly selected image (object URL, revoked on change/unmount).
 *  - In edit mode shows the current image until a replacement is chosen.
 *  - Clearing a new selection reverts to the existing image (it never deletes
 *    the existing image on the server — the contract has no such operation).
 */
export function ImageUpload({
  value,
  existingImageUrl,
  error,
  disabled = false,
  onChange,
  id = 'mosque-image',
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  // Build (and always revoke) an object URL for the selected image preview.
  useEffect(() => {
    if (value && value.type.startsWith('image/')) {
      const url = URL.createObjectURL(value)
      setPreviewUrl(url)
      return () => URL.revokeObjectURL(url)
    }
    setPreviewUrl(null)
    return undefined
  }, [value])

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    onChange(file ?? undefined)
  }

  function clearSelection() {
    onChange(undefined)
    if (inputRef.current) inputRef.current.value = ''
  }

  const errorId = `${id}-error`
  const showPreview = previewUrl ?? existingImageUrl ?? null
  const previewIsNew = Boolean(previewUrl)

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        className="text-sm font-medium text-slate-700 dark:text-slate-200"
      >
        Mosque image{' '}
        <span className="font-normal text-slate-400">(optional)</span>
      </label>

      <div className="flex items-start gap-4">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
          {showPreview ? (
            <img
              src={showPreview}
              alt={previewIsNew ? 'Selected image preview' : 'Current mosque image'}
              className="h-full w-full object-cover"
            />
          ) : (
            <span
              role="img"
              aria-label="No image selected"
              className="text-xs text-slate-400"
            >
              No image
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            disabled={disabled}
            onChange={handleFileChange}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-600 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-emerald-700 disabled:opacity-60 dark:text-slate-300"
          />
          <p className="text-xs text-slate-400">
            JPEG, PNG, or WebP · up to {MAX_IMAGE_MB} MB
          </p>
          {value ? (
            <button
              type="button"
              onClick={clearSelection}
              disabled={disabled}
              className="self-start rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Remove selected image
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  )
}
