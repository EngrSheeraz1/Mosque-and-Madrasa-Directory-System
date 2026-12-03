import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { GalleryManager } from './GalleryManager'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { mockGallery } from '../../../test/fixtures'
import { renderWithProviders } from '../../../test/utils'
import { createQueryClient } from '../../../app/queryClient'
import { adminGalleryQueryKeys } from '../../../shared/constants/queryKeys'
import { setUnauthorizedHandler } from '../../../shared/lib/axios'

const MOSQUE_ID = 'mosque-1'

function renderManager(queryClient = createQueryClient()) {
  renderWithProviders(<GalleryManager mosqueId={MOSQUE_ID} />, { queryClient })
}

describe('GalleryManager — display', () => {
  it('renders images in backend order, with captions and a missing-caption fallback', async () => {
    renderManager()
    await screen.findByText('Main entrance')

    const alts = screen.getAllByRole('img').map((img) => img.getAttribute('alt'))
    expect(alts).toEqual(['Main entrance', 'Gallery image', 'Prayer hall'])
    // Present captions render; the caption-less item shows a fallback.
    expect(screen.getByText('Prayer hall')).toBeInTheDocument()
    expect(screen.getByText('No caption')).toBeInTheDocument()
  })

  it('uses loading="lazy" on gallery images', async () => {
    renderManager()
    await screen.findByText('Main entrance')
    for (const img of screen.getAllByRole('img')) {
      expect(img).toHaveAttribute('loading', 'lazy')
    }
  })

  it('shows an empty state when there are no images', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id/gallery`, () =>
        HttpResponse.json({ data: [] }),
      ),
    )
    renderManager()
    expect(
      await screen.findByRole('heading', { name: /no gallery images yet/i }),
    ).toBeInTheDocument()
  })

  it('shows a loading state while fetching', () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id/gallery`, async () => {
        await delay(40)
        return HttpResponse.json({ data: mockGallery })
      }),
    )
    renderManager()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('shows an error state when the gallery read fails', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id/gallery`, () =>
        HttpResponse.json({ message: 'Gallery unavailable' }, { status: 500 }),
      ),
    )
    renderManager()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Gallery unavailable')).toBeInTheDocument()
  })
})

describe('GalleryManager — delete flow', () => {
  it('opens a confirmation dialog naming the image caption', async () => {
    const user = userEvent.setup()
    renderManager()
    await screen.findByText('Main entrance')

    await user.click(screen.getByRole('button', { name: 'Delete Main entrance' }))

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(within(dialog).getByText(/"Main entrance"/)).toBeInTheDocument()
  })

  it('cancel closes the dialog and sends no request', async () => {
    let deletes = 0
    server.use(
      http.delete(`${API_BASE}/gallery/:id`, () => {
        deletes += 1
        return HttpResponse.json({ data: { success: true } })
      }),
    )
    const user = userEvent.setup()
    renderManager()
    await screen.findByText('Main entrance')

    await user.click(screen.getByRole('button', { name: 'Delete Main entrance' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }),
    )

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(deletes).toBe(0)
  })

  it('confirm issues DELETE /gallery/:id and shows success feedback', async () => {
    let deletedId = ''
    server.use(
      http.delete(`${API_BASE}/gallery/:id`, ({ params }) => {
        deletedId = String(params.id)
        return HttpResponse.json({ data: { success: true } })
      }),
    )
    const user = userEvent.setup()
    renderManager()
    await screen.findByText('Main entrance')

    await user.click(screen.getByRole('button', { name: 'Delete Main entrance' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    )

    await waitFor(() => expect(deletedId).toBe('gallery-1'))
    expect(await screen.findByText('Image deleted.')).toBeInTheDocument()
  })

  it('disables the confirm button while the delete is pending', async () => {
    server.use(
      http.delete(`${API_BASE}/gallery/:id`, async () => {
        await delay(60)
        return HttpResponse.json({ data: { success: true } })
      }),
    )
    const user = userEvent.setup()
    renderManager()
    await screen.findByText('Main entrance')

    await user.click(screen.getByRole('button', { name: 'Delete Prayer hall' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    )

    const pending = await within(screen.getByRole('dialog')).findByRole('button', {
      name: 'Deleting…',
    })
    expect(pending).toBeDisabled()
  })

  it('invalidates the gallery query and drops the card after refetch', async () => {
    let list = [...mockGallery]
    const queryClient = createQueryClient()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    server.use(
      http.get(`${API_BASE}/mosques/:id/gallery`, () =>
        HttpResponse.json({ data: list }),
      ),
      http.delete(`${API_BASE}/gallery/:id`, ({ params }) => {
        list = list.filter((g) => g._id !== String(params.id))
        return HttpResponse.json({ data: { success: true } })
      }),
    )
    const user = userEvent.setup()
    renderManager(queryClient)
    await screen.findByText('Main entrance')

    await user.click(screen.getByRole('button', { name: 'Delete Main entrance' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    )

    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith({
        queryKey: adminGalleryQueryKeys.byMosque(MOSQUE_ID),
      }),
    )
    await waitFor(() =>
      expect(screen.queryByText('Main entrance')).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Prayer hall')).toBeInTheDocument()
  })

  it('keeps the card and shows the backend message on delete failure', async () => {
    server.use(
      http.delete(`${API_BASE}/gallery/:id`, () =>
        HttpResponse.json({ message: 'Cannot delete image' }, { status: 500 }),
      ),
    )
    const user = userEvent.setup()
    renderManager()
    await screen.findByText('Main entrance')

    await user.click(screen.getByRole('button', { name: 'Delete Main entrance' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    )

    const dialog = screen.getByRole('dialog')
    expect(await within(dialog).findByText('Cannot delete image')).toBeInTheDocument()
    // Card remains (no optimistic removal).
    expect(screen.getByText('Main entrance')).toBeInTheDocument()
  })

  it('routes a 401 from delete through the global unauthorized handler', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    server.use(
      http.delete(`${API_BASE}/gallery/:id`, () =>
        HttpResponse.json({ message: 'Authentication required' }, { status: 401 }),
      ),
    )
    const user = userEvent.setup()
    renderManager()
    await screen.findByText('Main entrance')

    await user.click(screen.getByRole('button', { name: 'Delete Main entrance' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    )

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1))
  })
})
