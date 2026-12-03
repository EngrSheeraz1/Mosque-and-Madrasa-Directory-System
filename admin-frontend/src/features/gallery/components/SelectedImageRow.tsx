import { MAX_CAPTION_LENGTH } from '../schemas/galleryUploadSchema'
import type { SelectedImage } from '../types/galleryUpload'

interface SelectedImageRowProps {
  item: SelectedImage
  index: number
  error?: string
  disabled?: boolean
  onCaptionChange: (id: string, caption: string) => void
  onRemove: (id: string) => void
}

const inputClass =
  'w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100'

/** One selected-file row: preview + filename + caption input + remove. */
export function SelectedImageRow({
  item,
  index,
  error,
  disabled = false,
  onCaptionChange,
  onRemove,
}: SelectedImageRowProps) {
  const captionId = `caption-${item.id}`
  const errorId = `${captionId}-error`

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-start dark:border-slate-700">
      <img
        src={item.previewUrl}
        alt={item.caption.trim() || `Selected image ${index + 1}: ${item.file.name}`}
        className="h-24 w-24 shrink-0 rounded-md object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p
          className="truncate text-sm font-medium text-slate-700 dark:text-slate-200"
          title={item.file.name}
        >
          {item.file.name}
        </p>
        <label htmlFor={captionId} className="text-xs text-slate-500 dark:text-slate-400">
          Caption for {item.file.name} (optional)
        </label>
        <input
          id={captionId}
          type="text"
          value={item.caption}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onCaptionChange(item.id, event.target.value)}
          className={inputClass}
        />
        <div className="flex items-center justify-between gap-2">
          <span
            className={
              item.caption.length > MAX_CAPTION_LENGTH
                ? 'text-xs font-medium text-red-600'
                : 'text-xs text-slate-400'
            }
          >
            {item.caption.length}/{MAX_CAPTION_LENGTH}
          </span>
          {error ? (
            <p id={errorId} role="alert" className="text-xs text-red-600">
              {error}
            </p>
          ) : null}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onRemove(item.id)}
        disabled={disabled}
        aria-label={`Remove ${item.file.name}`}
        className="self-start rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        Remove
      </button>
    </li>
  )
}
