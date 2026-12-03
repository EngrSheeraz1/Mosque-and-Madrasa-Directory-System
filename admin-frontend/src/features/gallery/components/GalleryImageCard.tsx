import { formatDate } from '../../../shared/lib/formatDate'
import type { GalleryImage } from '../types/gallery'

interface GalleryImageCardProps {
  item: GalleryImage
  disabled?: boolean
  onDelete: (item: GalleryImage) => void
}

/**
 * A single gallery image card. The caption doubles as alt text when present
 * (otherwise a generic fallback). `publicId` is never rendered.
 */
export function GalleryImageCard({
  item,
  disabled = false,
  onDelete,
}: GalleryImageCardProps) {
  return (
    <figure className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <img
        src={item.image.url}
        alt={item.caption ?? 'Gallery image'}
        loading="lazy"
        className="aspect-square w-full object-cover"
      />
      <figcaption className="flex flex-1 flex-col gap-2 p-3">
        {item.caption ? (
          <p className="text-sm text-slate-800 dark:text-slate-100">
            {item.caption}
          </p>
        ) : (
          <p className="text-sm italic text-slate-400">No caption</p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">
            {formatDate(item.createdAt)}
          </span>
          <button
            type="button"
            onClick={() => onDelete(item)}
            disabled={disabled}
            aria-label={`Delete ${item.caption ?? 'gallery image'}`}
            className="rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            Delete
          </button>
        </div>
      </figcaption>
    </figure>
  )
}
