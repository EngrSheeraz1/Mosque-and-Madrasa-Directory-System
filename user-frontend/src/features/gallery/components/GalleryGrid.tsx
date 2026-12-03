import { useState } from 'react'
import type { GalleryImage } from '../types/gallery'
import { Lightbox } from './Lightbox'

interface GalleryGridProps {
  images: GalleryImage[]
}

function altFor(image: GalleryImage, index: number): string {
  const caption = image.caption?.trim()
  return caption ? caption : `Gallery image ${index + 1}`
}

/**
 * Thumbnail grid in deterministic API order. Each thumbnail opens the lightbox;
 * captions are used as alt text (with a positional fallback when absent). The
 * Cloudinary `publicId` is never surfaced in the UI.
 */
export function GalleryGrid({ images }: GalleryGridProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((image, index) => (
          <li key={image._id}>
            <button
              type="button"
              onClick={() => setOpenIndex(index)}
              aria-label={
                image.caption?.trim()
                  ? `Open image: ${image.caption}`
                  : `Open gallery image ${index + 1}`
              }
              className="block w-full overflow-hidden rounded-lg border border-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-800"
            >
              <img
                src={image.image.url}
                alt={altFor(image, index)}
                loading="lazy"
                className="aspect-square w-full object-cover transition-transform hover:scale-105"
              />
            </button>
          </li>
        ))}
      </ul>

      {openIndex !== null ? (
        <Lightbox
          images={images}
          index={openIndex}
          onClose={() => setOpenIndex(null)}
          onIndexChange={setOpenIndex}
        />
      ) : null}
    </>
  )
}
