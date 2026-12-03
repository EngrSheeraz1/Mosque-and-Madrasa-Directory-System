import { LoadingSpinner } from '../../../shared/components/LoadingSpinner'
import { ErrorState } from '../../../shared/components/ErrorState'
import { EmptyState } from '../../../shared/components/EmptyState'
import { parseApiError } from '../../../shared/lib/apiError'
import { useGallery } from '../hooks/useGallery'
import { GalleryGrid } from './GalleryGrid'

interface GallerySectionProps {
  mosqueId: string
}

/**
 * Self-contained gallery for a mosque: fetches images and renders the grid, or
 * the appropriate loading / error / empty state. This is the gallery feature's
 * public surface consumed by the mosque details page (PLAN.md §3.4).
 */
export function GallerySection({ mosqueId }: GallerySectionProps) {
  const { data, isLoading, isError, error, refetch } = useGallery(mosqueId)

  if (isLoading) return <LoadingSpinner label="Loading gallery…" />

  if (isError) {
    return (
      <ErrorState
        title="Couldn’t load the gallery"
        message={parseApiError(error).message}
        onRetry={() => void refetch()}
      />
    )
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title="No gallery images"
        message="This mosque doesn’t have any gallery images yet."
      />
    )
  }

  return <GalleryGrid images={data} />
}
