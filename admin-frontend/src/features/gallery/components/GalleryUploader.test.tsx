import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { GalleryUploader } from './GalleryUploader'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { mockGallery } from '../../../test/fixtures'
import { renderWithProviders } from '../../../test/utils'
import { createQueryClient } from '../../../app/queryClient'
import { adminGalleryQueryKeys } from '../../../shared/constants/queryKeys'
import { setUnauthorizedHandler } from '../../../shared/lib/axios'

const MOSQUE_ID = 'm1'

function png(name: string, size = 1024): File {
  const file = new File([new Uint8Array(1)], name, { type: 'image/png' })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

function renderUploader(queryClient = createQueryClient()) {
  renderWithProviders(<GalleryUploader mosqueId={MOSQUE_ID} />, { queryClient })
}

const fileInput = () => screen.getByLabelText(/choose images/i)
const uploadButton = () => screen.getByRole('button', { name: /^upload/i })

describe('GalleryUploader — selection & validation', () => {
  it('disables upload when no files are selected', () => {
    renderUploader()
    expect(uploadButton()).toBeDisabled()
  })

  it('rejects more than 10 files, keeping only 10', async () => {
    const user = userEvent.setup()
    renderUploader()

    const eleven = Array.from({ length: 11 }, (_, i) => png(`img-${i}.png`))
    await user.upload(fileInput(), eleven)

    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(10)
    expect(screen.getByRole('alert')).toHaveTextContent(/up to 10 images/i)
  })

  it('rejects an unsupported MIME type before submission', async () => {
    renderUploader()

    // Drive the input directly: userEvent.upload honors the `accept` attribute
    // and would pre-filter the .gif, so it would never reach our validator.
    const gif = new File([new Uint8Array(1)], 'anim.gif', { type: 'image/gif' })
    fireEvent.change(fileInput(), { target: { files: [gif] } })

    expect(screen.queryByRole('button', { name: /^Remove / })).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/JPEG, PNG, or WebP/i)
  })

  it('rejects an oversized file before submission', async () => {
    const user = userEvent.setup()
    renderUploader()

    await user.upload(fileInput(), png('huge.png', 6 * 1024 * 1024))

    expect(screen.queryByRole('button', { name: /^Remove / })).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/5 MB or smaller/i)
  })

  it('flags an over-length caption and blocks submission', async () => {
    const user = userEvent.setup()
    renderUploader()

    await user.upload(fileInput(), png('a.png'))
    const caption = screen.getByLabelText(/caption for a\.png/i)
    fireEvent.change(caption, { target: { value: 'x'.repeat(301) } })

    expect(await screen.findByText(/at most 300 characters/i)).toBeInTheDocument()
    expect(uploadButton()).toBeDisabled()
  })

  it('removing a file removes its aligned caption (others keep theirs)', async () => {
    const user = userEvent.setup()
    renderUploader()

    await user.upload(fileInput(), [png('a.png'), png('b.png')])
    fireEvent.change(screen.getByLabelText(/caption for a\.png/i), {
      target: { value: 'AAA' },
    })
    fireEvent.change(screen.getByLabelText(/caption for b\.png/i), {
      target: { value: 'BBB' },
    })

    await user.click(screen.getByRole('button', { name: 'Remove a.png' }))

    expect(screen.queryByLabelText(/caption for a\.png/i)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/caption for b\.png/i)).toHaveValue('BBB')
  })

  it('revokes the object URL when a file is removed', async () => {
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL')
    const user = userEvent.setup()
    renderUploader()

    await user.upload(fileInput(), png('a.png'))
    await user.click(screen.getByRole('button', { name: 'Remove a.png' }))

    expect(revokeSpy).toHaveBeenCalled()
    revokeSpy.mockRestore()
  })
})

describe('GalleryUploader — upload flow', () => {
  it('sends exactly one batch request with all files on success', async () => {
    let posts = 0
    let imageCount = 0
    server.use(
      http.post(`${API_BASE}/gallery`, async ({ request }) => {
        posts += 1
        imageCount = (await request.formData()).getAll('images').length
        return HttpResponse.json({ data: mockGallery }, { status: 201 })
      }),
    )
    const user = userEvent.setup()
    renderUploader()

    await user.upload(fileInput(), [png('a.png'), png('b.png'), png('c.png')])
    await user.click(uploadButton())

    expect(await screen.findByRole('status')).toHaveTextContent(/uploaded 3 images/i)
    expect(posts).toBe(1)
    expect(imageCount).toBe(3)
  })

  it('clears the selection only after a successful upload', async () => {
    const user = userEvent.setup()
    renderUploader()

    await user.upload(fileInput(), png('a.png'))
    expect(screen.getByRole('button', { name: 'Remove a.png' })).toBeInTheDocument()

    await user.click(uploadButton())

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Remove a.png' }),
      ).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('status')).toHaveTextContent(/uploaded 1 image/i)
  })

  it('invalidates this mosque’s gallery query after a successful upload', async () => {
    const queryClient = createQueryClient()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    const user = userEvent.setup()
    renderUploader(queryClient)

    await user.upload(fileInput(), png('a.png'))
    await user.click(uploadButton())

    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith({
        queryKey: adminGalleryQueryKeys.byMosque(MOSQUE_ID),
      }),
    )
  })

  it('prevents duplicate submissions while an upload is in flight', async () => {
    let posts = 0
    server.use(
      http.post(`${API_BASE}/gallery`, async () => {
        posts += 1
        await delay(80)
        return HttpResponse.json({ data: mockGallery }, { status: 201 })
      }),
    )
    const user = userEvent.setup()
    renderUploader()

    await user.upload(fileInput(), png('a.png'))
    await user.click(uploadButton())

    const pending = await screen.findByRole('button', { name: 'Uploading…' })
    expect(pending).toBeDisabled()
    await user.click(pending) // disabled → no-op

    await screen.findByRole('status')
    expect(posts).toBe(1)
  })

  it('preserves selections and captions and shows the backend message on failure', async () => {
    server.use(
      http.post(`${API_BASE}/gallery`, () =>
        HttpResponse.json({ message: 'Upload rejected by server' }, { status: 400 }),
      ),
    )
    const user = userEvent.setup()
    renderUploader()

    await user.upload(fileInput(), png('a.png'))
    fireEvent.change(screen.getByLabelText(/caption for a\.png/i), {
      target: { value: 'Keep me' },
    })
    await user.click(uploadButton())

    expect(await screen.findByText('Upload rejected by server')).toBeInTheDocument()
    // Selection + caption preserved (cleared only on success).
    expect(screen.getByRole('button', { name: 'Remove a.png' })).toBeInTheDocument()
    expect(screen.getByLabelText(/caption for a\.png/i)).toHaveValue('Keep me')
  })

  it('routes a 401 through the global unauthorized handler', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    server.use(
      http.post(`${API_BASE}/gallery`, () =>
        HttpResponse.json({ message: 'Authentication required' }, { status: 401 }),
      ),
    )
    const user = userEvent.setup()
    renderUploader()

    await user.upload(fileInput(), png('a.png'))
    await user.click(uploadButton())

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1))
  })
})
