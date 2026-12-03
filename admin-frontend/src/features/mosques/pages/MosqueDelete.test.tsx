import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { MosqueListPage } from './MosqueListPage'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { makeMosque } from '../../../test/fixtures'
import { renderWithProviders } from '../../../test/utils'
import { createQueryClient } from '../../../app/queryClient'
import {
  adminMosqueQueryKeys,
  adminQueryKeys,
} from '../../../shared/constants/queryKeys'
import { setUnauthorizedHandler } from '../../../shared/lib/axios'

type UserEvent = ReturnType<typeof userEvent.setup>

const FIRST = 'Jamia Masjid Fixture' // mockMosques[0]._id === 'mosque-1'

async function openDialogFor(user: UserEvent, name: string) {
  await user.click(screen.getByRole('button', { name: `Delete ${name}` }))
  return screen.getByRole('dialog')
}

async function confirmDelete(user: UserEvent) {
  const dialog = screen.getByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
}

describe('MosqueListPage — delete flow', () => {
  it('opens a confirmation dialog identifying the mosque', async () => {
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText(FIRST)

    const dialog = await openDialogFor(user, FIRST)

    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(within(dialog).getByText(FIRST)).toBeInTheDocument()
  })

  it('cancel closes the dialog and sends no request', async () => {
    let deleteCalls = 0
    server.use(
      http.delete(`${API_BASE}/mosques/:id`, () => {
        deleteCalls += 1
        return HttpResponse.json({ data: { success: true } })
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText(FIRST)

    const dialog = await openDialogFor(user, FIRST)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(deleteCalls).toBe(0)
  })

  it('confirm issues DELETE /mosques/:id and shows success feedback', async () => {
    let deletedId = ''
    server.use(
      http.delete(`${API_BASE}/mosques/:id`, ({ params }) => {
        deletedId = String(params.id)
        return HttpResponse.json({ data: { success: true } })
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText(FIRST)

    await openDialogFor(user, FIRST)
    await confirmDelete(user)

    await waitFor(() => expect(deletedId).toBe('mosque-1'))
    expect(await screen.findByText(/was deleted/i)).toBeInTheDocument()
  })

  it('disables the confirm button while the delete is pending', async () => {
    let deleteCalls = 0
    server.use(
      http.delete(`${API_BASE}/mosques/:id`, async () => {
        deleteCalls += 1
        await delay(60)
        return HttpResponse.json({ data: { success: true } })
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText(FIRST)

    await openDialogFor(user, FIRST)
    await confirmDelete(user)

    const pendingBtn = await within(screen.getByRole('dialog')).findByRole(
      'button',
      { name: 'Deleting…' },
    )
    expect(pendingBtn).toBeDisabled()

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(deleteCalls).toBe(1)
  })

  it('invalidates the mosque list queries on success', async () => {
    const queryClient = createQueryClient()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, {
      initialEntries: ['/mosques'],
      queryClient,
    })
    await screen.findByText(FIRST)

    await openDialogFor(user, FIRST)
    await confirmDelete(user)

    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith({ queryKey: adminMosqueQueryKeys.all }),
    )
  })

  it('invalidates the dashboard stats query on success', async () => {
    const queryClient = createQueryClient()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, {
      initialEntries: ['/mosques'],
      queryClient,
    })
    await screen.findByText(FIRST)

    await openDialogFor(user, FIRST)
    await confirmDelete(user)

    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith({ queryKey: adminQueryKeys.stats }),
    )
  })

  it('removes the deleted row after the list refetches', async () => {
    let list = [
      makeMosque({ _id: 'm-1', mosqueName: 'Alpha Mosque', image: undefined }),
      makeMosque({ _id: 'm-2', mosqueName: 'Beta Mosque', image: undefined }),
    ]
    server.use(
      http.get(`${API_BASE}/mosques`, () =>
        HttpResponse.json({
          data: list,
          meta: { page: 1, limit: 12, total: list.length, totalPages: 1 },
        }),
      ),
      http.delete(`${API_BASE}/mosques/:id`, ({ params }) => {
        list = list.filter((m) => m._id !== String(params.id))
        return HttpResponse.json({ data: { success: true } })
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText('Alpha Mosque')

    await openDialogFor(user, 'Alpha Mosque')
    await confirmDelete(user)

    await waitFor(() =>
      expect(screen.queryByText('Alpha Mosque')).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Beta Mosque')).toBeInTheDocument()
  })

  it('moves to the previous page when the last item on page > 1 is deleted', async () => {
    const pages: number[] = []
    server.use(
      http.get(`${API_BASE}/mosques`, ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page') ?? '1')
        pages.push(page)
        if (page >= 2) {
          return HttpResponse.json({
            data: [makeMosque({ _id: 'last', mosqueName: 'Last Mosque', image: undefined })],
            meta: { page, limit: 12, total: 13, totalPages: 2 },
          })
        }
        return HttpResponse.json({
          data: [makeMosque({ _id: 'a', mosqueName: 'First Mosque', image: undefined })],
          meta: { page: 1, limit: 12, total: 13, totalPages: 2 },
        })
      }),
      http.delete(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ data: { success: true } }),
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, {
      initialEntries: ['/mosques?page=2'],
    })
    await screen.findByText('Last Mosque')

    await openDialogFor(user, 'Last Mosque')
    await confirmDelete(user)

    await waitFor(() => expect(pages).toContain(1))
    expect(await screen.findByText('First Mosque')).toBeInTheDocument()
  })

  it('shows the backend error message and keeps the dialog open on failure', async () => {
    server.use(
      http.delete(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Cannot delete mosque' }, { status: 500 }),
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText(FIRST)

    await openDialogFor(user, FIRST)
    await confirmDelete(user)

    const dialog = screen.getByRole('dialog')
    expect(
      await within(dialog).findByText('Cannot delete mosque'),
    ).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('a 401 from delete triggers the global unauthorized handler', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    server.use(
      http.delete(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Authentication required' }, { status: 401 }),
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(<MosqueListPage />, { initialEntries: ['/mosques'] })
    await screen.findByText(FIRST)

    await openDialogFor(user, FIRST)
    await confirmDelete(user)

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1))
  })
})
