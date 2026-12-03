import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { MosqueEditPage } from './MosqueEditPage'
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

const ID = 'mosque-42'

beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
})

function renderEdit(queryClient = createQueryClient()) {
  return renderWithProviders(
    <Routes>
      <Route path="/mosques/:id/edit" element={<MosqueEditPage />} />
      <Route path="/mosques/:id" element={<MosqueViewPage />} />
    </Routes>,
    { initialEntries: [`/mosques/${ID}/edit`], queryClient },
  )
}

describe('MosqueEditPage', () => {
  it('loads the mosque by id and prefills every field', async () => {
    let requestedPath = ''
    server.use(
      http.get(`${API_BASE}/mosques/:id`, ({ params }) => {
        requestedPath = String(params.id)
        return HttpResponse.json({ data: makeMosque({ _id: ID }) })
      }),
    )
    renderEdit()

    // Prefilled from the backend record.
    expect(await screen.findByDisplayValue('Jamia Masjid Fixture')).toBeInTheDocument()
    expect(requestedPath).toBe(ID)
    expect(screen.getByLabelText(/imam name/i)).toHaveValue('Imam Abdullah')
    expect(screen.getByLabelText(/city/i)).toHaveValue('Islamabad')
    expect(screen.getByLabelText(/area/i)).toHaveValue('G-10')
    expect(screen.getByLabelText(/fajr/i)).toHaveValue('05:00')
    // hasMadrasa true -> madrasaName visible and prefilled.
    expect(screen.getByLabelText(/madrasa name/i)).toHaveValue('Madrasa Al-Noor')
  })

  it('maps GeoJSON [longitude, latitude] to the correct inputs (no swap)', async () => {
    // coordinates: [73.06, 33.7] => longitude 73.06, latitude 33.7
    renderEdit()
    await screen.findByDisplayValue('Jamia Masjid Fixture')

    expect(screen.getByLabelText(/latitude/i)).toHaveValue('33.7')
    expect(screen.getByLabelText(/longitude/i)).toHaveValue('73.06')
  })

  it('shows the existing image as a preview', async () => {
    renderEdit()
    await screen.findByDisplayValue('Jamia Masjid Fixture')

    const img = screen.getByRole('img', { name: /current mosque image/i })
    expect(img).toHaveAttribute('src', 'https://cdn.example.com/mosque.jpg')
  })

  it('submits a valid PUT without appending an image when none is selected', async () => {
    let captured: FormData | null = null
    server.use(
      http.put(`${API_BASE}/mosques/:id`, async ({ params, request }) => {
        captured = await request.formData()
        return HttpResponse.json({
          data: makeMosque({ _id: String(params.id) }),
        })
      }),
    )
    const user = userEvent.setup()
    renderEdit()
    await screen.findByDisplayValue('Jamia Masjid Fixture')

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText(/was updated/i)).toBeInTheDocument()
    const form = captured as unknown as FormData
    expect(form.has('image')).toBe(false)
    expect(form.get('hasMadrasa')).toBe('true')
    expect(form.get('madrasaName')).toBe('Madrasa Al-Noor')
    expect(form.get('latitude')).toBe('33.7')
    expect(form.get('longitude')).toBe('73.06')
  })

  it('appends the image when a replacement is selected', async () => {
    let captured: FormData | null = null
    server.use(
      http.put(`${API_BASE}/mosques/:id`, async ({ params, request }) => {
        captured = await request.formData()
        return HttpResponse.json({
          data: makeMosque({ _id: String(params.id) }),
        })
      }),
    )
    const user = userEvent.setup()
    renderEdit()
    await screen.findByDisplayValue('Jamia Masjid Fixture')

    const file = new File([new Uint8Array(1)], 'new.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText(/mosque image/i), file)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await screen.findByText(/was updated/i)
    const form = captured as unknown as FormData
    // Parsed across the MSW boundary the entry is an undici File (not jsdom's
    // global File), so assert on its file-like shape rather than instanceof.
    const image = form.get('image')
    expect(image).not.toBeNull()
    expect(typeof image).not.toBe('string')
    expect((image as File).type).toBe('image/png')
  })

  it('invalidates the list, this detail, and stats on success', async () => {
    const queryClient = createQueryClient()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    const user = userEvent.setup()
    renderEdit(queryClient)
    await screen.findByDisplayValue('Jamia Masjid Fixture')

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith({ queryKey: adminMosqueQueryKeys.all }),
    )
    expect(spy).toHaveBeenCalledWith({
      queryKey: adminMosqueQueryKeys.detail(ID),
    })
    expect(spy).toHaveBeenCalledWith({ queryKey: adminQueryKeys.stats })
  })

  it('shows an invalid-link state on a 400', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Invalid id' }, { status: 400 }),
      ),
    )
    renderEdit()
    expect(await screen.findByText(/invalid mosque link/i)).toBeInTheDocument()
  })

  it('shows a not-found state on a 404', async () => {
    server.use(
      http.get(`${API_BASE}/mosques/:id`, () =>
        HttpResponse.json({ message: 'Not found' }, { status: 404 }),
      ),
    )
    renderEdit()
    expect(await screen.findByText(/mosque not found/i)).toBeInTheDocument()
  })
})
