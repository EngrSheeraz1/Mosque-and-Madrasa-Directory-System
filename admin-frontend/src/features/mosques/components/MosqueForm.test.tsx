import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MosqueForm } from './MosqueForm'
import { emptyMosqueFormValues } from '../types/mosqueForm'

type UserEvent = ReturnType<typeof userEvent.setup>

// Render with no Google Maps key so MapPicker shows its fallback (no <Map>,
// which would require an APIProvider) — the manual coordinate inputs remain the
// source of truth, exactly matching the no-key production path.
beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
})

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

function renderCreate(onSubmit = vi.fn(), submitting = false) {
  render(
    <MosqueForm
      mode="create"
      defaultValues={emptyMosqueFormValues}
      submitting={submitting}
      onSubmit={onSubmit}
    />,
  )
  return onSubmit
}

describe('MosqueForm', () => {
  it('renders the semantic sections and the map fallback with no API key', () => {
    renderCreate()
    for (const legend of [
      'Mosque information',
      'Madrasa',
      'Prayer timings',
      'Location',
      'Image',
    ]) {
      expect(screen.getByText(legend)).toBeInTheDocument()
    }
    expect(screen.getByRole('note')).toHaveTextContent(/map unavailable/i)
  })

  it('blocks submission and shows validation errors when required fields are empty', async () => {
    const user = userEvent.setup()
    const onSubmit = renderCreate()

    await user.click(screen.getByRole('button', { name: 'Create mosque' }))

    expect(await screen.findByText('Mosque name is required')).toBeInTheDocument()
    expect(screen.getByText('Fajr time is required')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits manual coordinates without a map', async () => {
    const user = userEvent.setup()
    const onSubmit = renderCreate()

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Create mosque' }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    const values = onSubmit.mock.calls[0][0]
    expect(values.latitude).toBe('24.86')
    expect(values.longitude).toBe('67.01')
    expect(values.contactNumber).toBe('+92 300 1234567')
  })

  it('reveals madrasaName when hasMadrasa is checked and clears it when unchecked', async () => {
    const user = userEvent.setup()
    renderCreate()

    expect(screen.queryByLabelText(/madrasa name/i)).not.toBeInTheDocument()

    await user.click(screen.getByLabelText(/this mosque has a madrasa/i))
    const madrasaInput = screen.getByLabelText(/madrasa name/i)
    await user.type(madrasaInput, 'Madrasa Al-Noor')
    expect(madrasaInput).toHaveValue('Madrasa Al-Noor')

    // Unchecking hides the field and clears its value.
    await user.click(screen.getByLabelText(/this mosque has a madrasa/i))
    expect(screen.queryByLabelText(/madrasa name/i)).not.toBeInTheDocument()

    // Re-checking shows it empty again (value was cleared, not retained).
    await user.click(screen.getByLabelText(/this mosque has a madrasa/i))
    expect(screen.getByLabelText(/madrasa name/i)).toHaveValue('')
  })

  it('requires madrasaName when hasMadrasa is checked', async () => {
    const user = userEvent.setup()
    const onSubmit = renderCreate()

    await fillRequired(user)
    await user.click(screen.getByLabelText(/this mosque has a madrasa/i))
    await user.click(screen.getByRole('button', { name: 'Create mosque' }))

    expect(
      await screen.findByText(/madrasa name is required/i),
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('uses distinct button labels and a disabled pending state per mode', () => {
    const { unmount } = render(
      <MosqueForm
        mode="create"
        defaultValues={emptyMosqueFormValues}
        submitting
        onSubmit={vi.fn()}
      />,
    )
    const creating = screen.getByRole('button', { name: 'Creating…' })
    expect(creating).toBeDisabled()
    unmount()

    render(
      <MosqueForm
        mode="edit"
        defaultValues={emptyMosqueFormValues}
        submitting={false}
        onSubmit={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument()
  })

  it('surfaces a server-level error banner', () => {
    render(
      <MosqueForm
        mode="create"
        defaultValues={emptyMosqueFormValues}
        submitting={false}
        serverError="Validation failed"
        onSubmit={vi.fn()}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Validation failed')
  })
})
