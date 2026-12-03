import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { getApiErrorMessage } from '../../../shared/lib/apiError'
import { useUploadGallery } from '../hooks/useUploadGallery'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_GALLERY_FILES,
  MAX_IMAGE_MB,
  captionError,
  galleryFileError,
} from '../schemas/galleryUploadSchema'
import type { SelectedImage } from '../types/galleryUpload'
import { SelectedImageRow } from './SelectedImageRow'

interface GalleryUploaderProps {
  mosqueId: string
}

let selectionSeq = 0
const nextId = () => `sel-${selectionSeq++}`

/**
 * Batch gallery uploader. Selected files live in local component state (with
 * per-file object-URL previews and index-aligned captions); a single all-or-
 * nothing POST is sent on submit. Selections/captions are preserved on a backend
 * error and cleared only after a successful upload.
 */
export function GalleryUploader({ mosqueId }: GalleryUploaderProps) {
  const upload = useUploadGallery(mosqueId)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [items, setItems] = useState<SelectedImage[]>([])
  const [rejections, setRejections] = useState<string[]>([])
  const [success, setSuccess] = useState<string | null>(null)

  // Revoke every outstanding preview URL on unmount (latest via ref).
  const itemsRef = useRef(items)
  itemsRef.current = items
  useEffect(
    () => () => {
      for (const item of itemsRef.current) URL.revokeObjectURL(item.previewUrl)
    },
    [],
  )

  function handleFilesSelected(fileList: FileList | null) {
    const incoming = Array.from(fileList ?? [])
    const additions: SelectedImage[] = []
    const rejected: string[] = []

    for (const file of incoming) {
      if (items.length + additions.length >= MAX_GALLERY_FILES) {
        rejected.push(
          `"${file.name}" skipped — up to ${MAX_GALLERY_FILES} images per upload.`,
        )
        continue
      }
      const fileError = galleryFileError(file)
      if (fileError) {
        rejected.push(`"${file.name}" ${fileError}`)
        continue
      }
      additions.push({
        id: nextId(),
        file,
        previewUrl: URL.createObjectURL(file),
        caption: '',
      })
    }

    if (additions.length > 0) {
      setItems((prev) => [...prev, ...additions])
      setSuccess(null)
    }
    setRejections(rejected)
    // Reset the input so selecting the same file again re-triggers change.
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function setCaption(id: string, caption: string) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, caption } : item)),
    )
  }

  function removeItem(id: string) {
    const target = items.find((item) => item.id === id)
    if (target) URL.revokeObjectURL(target.previewUrl)
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  const captionErrors = items.map((item) => captionError(item.caption))
  const hasCaptionError = captionErrors.some(Boolean)
  const canSubmit =
    items.length > 0 &&
    items.length <= MAX_GALLERY_FILES &&
    !hasCaptionError &&
    !upload.isPending

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canSubmit) return
    const count = items.length
    upload.mutate(
      {
        mosqueId,
        items: items.map((item) => ({ file: item.file, caption: item.caption })),
      },
      {
        onSuccess: () => {
          for (const item of items) URL.revokeObjectURL(item.previewUrl)
          setItems([])
          setRejections([])
          setSuccess(`Uploaded ${count} image${count === 1 ? '' : 's'}.`)
        },
      },
    )
  }

  return (
    <section
      aria-labelledby="gallery-uploader-heading"
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
    >
      <div>
        <h2
          id="gallery-uploader-heading"
          className="text-base font-semibold text-slate-900 dark:text-slate-100"
        >
          Add images
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          JPEG, PNG, or WebP · up to {MAX_IMAGE_MB} MB each · max{' '}
          {MAX_GALLERY_FILES} images per upload.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="gallery-files"
            className="text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Choose images
          </label>
          <input
            ref={fileInputRef}
            id="gallery-files"
            type="file"
            multiple
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            disabled={upload.isPending || items.length >= MAX_GALLERY_FILES}
            onChange={(event) => handleFilesSelected(event.target.files)}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-600 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-emerald-700 disabled:opacity-60 dark:text-slate-300"
          />
        </div>

        {rejections.length > 0 ? (
          <ul role="alert" className="flex flex-col gap-1">
            {rejections.map((message) => (
              <li key={message} className="text-xs text-red-600">
                {message}
              </li>
            ))}
          </ul>
        ) : null}

        {items.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {items.map((item, index) => (
              <SelectedImageRow
                key={item.id}
                item={item}
                index={index}
                error={captionErrors[index]}
                disabled={upload.isPending}
                onCaptionChange={setCaption}
                onRemove={removeItem}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No images selected yet.
          </p>
        )}

        {upload.isError ? (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          >
            {getApiErrorMessage(upload.error, 'Upload failed. Please try again.')}
          </p>
        ) : null}

        <div aria-live="polite" className="min-h-0">
          {success ? (
            <p
              role="status"
              className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              {success}
            </p>
          ) : null}
        </div>

        <div>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {upload.isPending
              ? 'Uploading…'
              : items.length > 0
                ? `Upload ${items.length} image${items.length === 1 ? '' : 's'}`
                : 'Upload images'}
          </button>
        </div>
      </form>
    </section>
  )
}
