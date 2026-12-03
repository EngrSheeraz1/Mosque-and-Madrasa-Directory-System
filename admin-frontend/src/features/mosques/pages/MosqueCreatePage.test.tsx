import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { delay, http, HttpResponse } from 'msw'
import { MosqueCreatePage } from './MosqueCreatePage'
import { MosqueViewPage } from './MosqueViewPage'
import { server } from '../../../test/server'
import { API_BASE } from '../../../test/handlers'
import { makeMosque } from '../../../test/fixtures'
import { renderWithProviders } from '../../../test/utils'
import { createQueryClient } from '../../../app/queryClient'
import {
  adminMosqueQueryKeys,
  adminQueryKeys,
} from '../../../shared/constants/queryKeys'

type UserEvent = ReturnType<typeof userEvent.setup>

beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
})

function renderCreate(queryClient = createQueryClient()) {
  return renderWithProviders(
    <Routes>
      <Route path="/mosques/new" element={<MosqueCreatePage />} />
      <Route path="/mosques/:id" element={<MosqueViewPage />} />
    </Routes>,
    { initialEntries: ['/mosques/new'], queryClient },
  )
}

async function fillRequired(user: UserEvent) {
  await user.type(screen.getByLabelText(/mosque name/i), 'Test Mosque')
  await user.type(screen.getByLabelText(/imam name/i), 'Imam Test')
  await user.type(screen.getByLabelText(/address/i), '123 Test Street')
  await user.type(screen.getByLabelText(/city/i), 'Karachi')
  await user.type(screen.getByLabelText(/area/i), 'Clifton')
  await user.type(screen.getByLabelText(/contact number/i), '+92 300 1234567')
  await user.type(screen.getByLabelText(/latitude/i), '24.86')
  await user.type(screen.getByLabelText(/longitude/i), '67.01')
  await user.type(screen.getByLabelText(/fajr/i), '05:00')
  await user.type(screen.getByLabelText(/zuhr/i), '13:00')
  await user.type(screen.getByLabelText(/asr/i), '16:30')
  await user.type(screen.getByLabelText(/maghrib/i), '18:45')
  await user.type(screen.getByLabelText(/isha/i), '20:00')
  await user.type(screen.getByLabelText(/jumu/i), '13:30')
}

describe('MosqueCreatePage', () => {
  it('renders the create form', () => {
    renderCreate()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Add Mosque' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Create mosque' }),
    ).toBeInTheDocument()
  })

  it('submits a valid form as multipart POST /mosques and navigates to the new mosque', async () => {
    let captured: FormData | null = null
    server.use(
      http.post(`${API_BASE}/mosques`, async ({ request }) => {
        captured = await request.formData()
        return HttpResponse.json(
          {
            data: makeMosque({
              _id: 'created-1',
              mosqueName: String(captured.get('mosqueName')),
            }),
          },
          { status: 201 },
        )
      }),
    )
    const user = userEvent.setup()
    renderCreate()

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Create mosque' }))

    // Navigated to the view page, showing the success flash from router state.
    expect(await screen.findByText(/was created/i)).toBeInTheDocument()

    const form = captured as unknown as FormData
    expect(form).not.toBeNull()
    expect(form.get('mosqueName')).toBe('Test Mosque')
    expect(form.get('hasMadrasa')).toBe('false')
    expect(form.has('description')).toBe(false)
    expect(form.has('image')).toBe(false)
    expect(form.get('latitude')).toBe('24.86')
    expect(form.get('longitude')).toBe('67.01')
    expect(JSON.parse(String(form.get('prayerTimings')))).toMatchObject({
      fajr: '05:00',
      jumuah: '13:30',
    })
  })

  it('invalidates mosque lists and dashboard stats on success', async () => {
    const queryClient = createQueryClient()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    const user = userEvent.setup()
    renderCreate(queryClient)

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Create mosque' }))

    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith({ queryKey: adminMosqueQueryKeys.all }),
    )
    expect(spy).toHaveBeenCalledWith({ queryKey: adminQueryKeys.stats })
  })

  it('keeps the form and shows the backend message on a validation error', async () => {
    server.use(
      http.post(`${API_BASE}/mosques`, () =>
        HttpResponse.json(
          { message: 'Validation failed', errors: [] },
          { status: 400 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderCreate()

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Create mosque' }))

    expect(await screen.findByText('Validation failed')).toBeInTheDocument()
    // Still on the create form with values preserved.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Add Mosque' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/mosque name/i)).toHaveValue('Test Mosque')
  })

  it('prevents duplicate submissions while the request is in flight', async () => {
    let posts = 0
    server.use(
      http.post(`${API_BASE}/mosques`, async () => {
        posts += 1
        await delay(80)
        return HttpResponse.json(
          { data: makeMosque({ _id: 'created-1' }) },
          { status: 201 },
        )
      }),
    )
    const user = userEvent.setup()
    renderCreate()

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Create mosque' }))

    const pending = await screen.findByRole('button', { name: 'Creating…' })
    expect(pending).toBeDisabled()
    await user.click(pending) // disabled → no-op

    await screen.findByText(/was created/i)
    expect(posts).toBe(1)
  })
})
