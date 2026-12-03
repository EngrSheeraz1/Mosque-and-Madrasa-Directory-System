import { useState } from 'react'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { EmptyState } from '../../../shared/components/EmptyState'
import { ErrorState } from '../../../shared/components/ErrorState'
import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { getApiErrorMessage } from '../../../shared/lib/apiError'
import { useGallery } from '../hooks/useGallery'
import { useDeleteGalleryImage } from '../hooks/useDeleteGalleryImage'
import type { GalleryImage } from '../types/gallery'
import { GalleryImageCard } from './GalleryImageCard'

interface GalleryManagerProps {
  mosqueId: string
}

/**
 * Displays the current gallery (in backend order) with a per-image delete flow
 * confirmed through the shared ConfirmDialog. Deletion is non-optimistic — the
 * card is removed by refetch after a successful invalidation.
 */
export function GalleryManager({ mosqueId }: GalleryManagerProps) {
  const gallery = useGallery(mosqueId)
  const deleteMutation = useDeleteGalleryImage(mosqueId)
  const [target, setTarget] = useState<GalleryImage | null>(null)
  const [flash, setFlash] = useState<string | null>(null)

  function requestDelete(item: GalleryImage) {
    deleteMutation.reset()
    setTarget(item)
  }

  function cancelDelete() {
    if (deleteMutation.isPending) return
    deleteMutation.reset()
    setTarget(null)
  }

  function confirmDelete() {
    if (!target) return
    deleteMutation.mutate(target._id, {
      onSuccess: () => {
        setFlash('Image deleted.')
        setTarget(null)
      },
    })
  }

  return (
    <section
      aria-labelledby="gallery-manager-heading"
      className="flex flex-col gap-4"
    >
      <h2
        id="gallery-manager-heading"
        className="text-base font-semibold text-slate-900 dark:text-slate-100"
      >
        Current gallery
      </h2>

      {flash ? (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {flash}
        </div>
      ) : null}

      {gallery.isLoading ? (
        <LoadingSpinner label="Loading gallery…" />
      ) : gallery.isError ? (
        <ErrorState
          title="Could not load the gallery"
          message={getApiErrorMessage(gallery.error, 'Please try again.')}
          onRetry={() => gallery.refetch()}
        />
      ) : gallery.data && gallery.data.length === 0 ? (
        <EmptyState
          title="No gallery images yet"
          message="Use the uploader above to add images to this mosque's gallery."
        />
      ) : gallery.data ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {gallery.data.map((item) => (
            <GalleryImageCard
              key={item._id}
              item={item}
              disabled={deleteMutation.isPending && target?._id === item._id}
              onDelete={requestDelete}
            />
          ))}
        </div>
      ) : null}

      <ConfirmDialog
        open={target !== null}
        title="Delete image"
        description={
          target ? (
            <>
              Are you sure you want to delete{' '}
              <strong className="font-semibold">
                {target.caption ? `"${target.caption}"` : 'this image'}
              </strong>
              ? This cannot be undone.
            </>
          ) : null
        }
        confirmLabel="Delete"
        confirming={deleteMutation.isPending}
        errorMessage={
          deleteMutation.isError
            ? getApiErrorMessage(
                deleteMutation.error,
                'Could not delete the image.',
              )
            : undefined
        }
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </section>
  )
}
