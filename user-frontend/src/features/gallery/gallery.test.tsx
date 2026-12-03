import type { ReactNode } from 'react'
import { render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { renderWithProviders } from '../../test/utils'
import { server } from '../../test/server'
import { makeGalleryImage } from '../../test/fixtures'
import { createQueryClient } from '../../app/queryClient'
import { GalleryGrid } from './components/GalleryGrid'
import { GallerySection } from './components/GallerySection'
import { useGallery } from './hooks/useGallery'

const images = [
  makeGalleryImage({ _id: 'g1', caption: 'Main prayer hall' }),
  makeGalleryImage({ _id: 'g2', caption: undefined }),
  makeGalleryImage({ _id: 'g3', caption: 'Minaret at dusk' }),
]

function makeWrapper() {
  const client = createQueryClient()
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

describe('GalleryGrid + Lightbox', () => {
  it('renders images with captions or a positional fallback as alt text', () => {
    render(<GalleryGrid images={images} />)
    expect(screen.getByAltText('Main prayer hall')).toBeInTheDocument()
    expect(screen.getByAltText('Gallery image 2')).toBeInTheDocument()
    expect(screen.getByAltText('Minaret at dusk')).toBeInTheDocument()
  })

  it('opens the lightbox, navigates next/prev, and closes with Escape', async () => {
    const user = userEvent.setup()
    render(<GalleryGrid images={images} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Open image: Main prayer hall' }),
    )
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Main prayer hall')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Next image' }))
    expect(within(dialog).getByRole('img')).toHaveAttribute(
      'alt',
      'Gallery image 2',
    )

    await user.click(
      within(dialog).getByRole('button', { name: 'Previous image' }),
    )
    expect(within(dialog).getByText('Main prayer hall')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes the lightbox with the close button', async () => {
    const user = userEvent.setup()
    render(<GalleryGrid images={images} />)
    await user.click(
      screen.getByRole('button', { name: 'Open image: Main prayer hall' }),
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close gallery' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('moves focus to the close button on open and restores it to the trigger on close', async () => {
    const user = userEvent.setup()
    render(<GalleryGrid images={images} />)
    const trigger = screen.getByRole('button', { name: 'Open image: Main prayer hall' })

    await user.click(trigger)
    // Focus moved into the modal (close button).
    expect(screen.getByRole('button', { name: 'Close gallery' })).toHaveFocus()

    await user.keyboard('{Escape}')
    // Focus returned to the thumbnail that opened it.
    expect(trigger).toHaveFocus()
  })
})

describe('GallerySection', () => {
  it('shows an empty state when the mosque has no images', async () => {
    server.use(
      http.get('*/api/mosques/:id/gallery', () =>
        HttpResponse.json({ data: [] }),
      ),
    )
    renderWithProviders(<GallerySection mosqueId="m1" />)
    expect(await screen.findByText(/no gallery images/i)).toBeInTheDocument()
  })

  it('renders the grid when images exist', async () => {
    server.use(
      http.get('*/api/mosques/:id/gallery', () =>
        HttpResponse.json({
          data: [makeGalleryImage({ _id: 'g1', caption: 'Courtyard' })],
        }),
      ),
    )
    renderWithProviders(<GallerySection mosqueId="m1" />)
    expect(await screen.findByAltText('Courtyard')).toBeInTheDocument()
  })
})

describe('useGallery id gating', () => {
  it('does not fetch without a mosque id', () => {
    const { result } = renderHook(() => useGallery(undefined), {
      wrapper: makeWrapper(),
    })
    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.data).toBeUndefined()
  })
})
