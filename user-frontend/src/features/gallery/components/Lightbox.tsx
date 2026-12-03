import { useCallback, useEffect, useRef } from 'react'
import type { GalleryImage } from '../types/gallery'

interface LightboxProps {
  images: GalleryImage[]
  index: number
  onClose: () => void
  onIndexChange: (index: number) => void
}

function altFor(image: GalleryImage, index: number): string {
  const caption = image.caption?.trim()
  return caption ? caption : `Gallery image ${index + 1}`
}

/**
 * Accessible modal image viewer: Escape closes, ←/→ navigate (wrapping),
 * backdrop click closes, focus moves to the close button on open. The index is
 * always clamped, so an invalid index can never render.
 */
export function Lightbox({
  images,
  index,
  onClose,
  onIndexChange,
}: LightboxProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const count = images.length
  const clamped = Math.min(Math.max(index, 0), Math.max(count - 1, 0))

  const goPrev = useCallback(() => {
    onIndexChange((clamped - 1 + count) % count)
  }, [clamped, count, onIndexChange])

  const goNext = useCallback(() => {
    onIndexChange((clamped + 1) % count)
  }, [clamped, count, onIndexChange])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      else if (event.key === 'ArrowLeft') goPrev()
      else if (event.key === 'ArrowRight') goNext()
      else if (event.key === 'Tab') {
        // Trap focus inside the modal so Tab/Shift+Tab cycle its controls only.
        const focusables = dialogRef.current
          ? Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button'))
          : []
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, goPrev, goNext])

  // Move focus into the dialog on open and restore it to the triggering element
  // (the thumbnail) on close — a proper modal focus round-trip.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => {
      previouslyFocused?.focus?.()
    }
  }, [])

  const image = images[clamped]
  if (!image) return null

  const caption = image.caption?.trim()

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Gallery image viewer"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="relative max-h-full w-full max-w-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close gallery"
          className="absolute right-2 top-2 z-10 rounded-full bg-black/60 px-3 py-1.5 text-lg leading-none text-white hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span aria-hidden="true">✕</span>
        </button>

        <img
          src={image.image.url}
          alt={altFor(image, clamped)}
          className="mx-auto max-h-[80vh] w-auto rounded-lg object-contain"
        />

        {caption ? (
          <p className="mt-3 text-center text-sm text-white">{caption}</p>
        ) : null}

        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 px-3 py-2 text-xl leading-none text-white hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span aria-hidden="true">‹</span>
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 px-3 py-2 text-xl leading-none text-white hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span aria-hidden="true">›</span>
            </button>
          </>
        ) : null}
      </div>
    </div>
  )
}
