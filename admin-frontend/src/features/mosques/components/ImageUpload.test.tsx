import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ImageUpload } from './ImageUpload'

function pngFile(name = 'photo.png'): File {
  return new File([new Uint8Array(1)], name, { type: 'image/png' })
}

/** Stateful wrapper mirroring how MosqueForm drives ImageUpload (controlled). */
function Harness({ existingImageUrl }: { existingImageUrl?: string }) {
  const [file, setFile] = useState<File | undefined>(undefined)
  return (
    <ImageUpload
      value={file}
      existingImageUrl={existingImageUrl}
      onChange={setFile}
    />
  )
}

describe('ImageUpload', () => {
  it('renders an accessible file input labelled as optional', () => {
    render(<ImageUpload onChange={vi.fn()} />)
    const input = screen.getByLabelText(/mosque image/i)
    expect(input).toHaveAttribute('type', 'file')
    expect(input).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp')
  })

  it('shows a placeholder when there is no image', () => {
    render(<ImageUpload onChange={vi.fn()} />)
    expect(screen.getByRole('img', { name: /no image selected/i })).toBeInTheDocument()
  })

  it('reports the selected file through onChange', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<ImageUpload onChange={onChange} />)

    await user.upload(screen.getByLabelText(/mosque image/i), pngFile())

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBeInstanceOf(File)
  })

  it('previews a newly selected image', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.upload(screen.getByLabelText(/mosque image/i), pngFile())

    expect(
      await screen.findByRole('img', { name: /selected image preview/i }),
    ).toBeInTheDocument()
  })

  it('shows the existing image in edit mode until a replacement is chosen', async () => {
    const user = userEvent.setup()
    render(<Harness existingImageUrl="https://cdn.example.com/current.jpg" />)

    // Initially the current image is shown.
    expect(
      screen.getByRole('img', { name: /current mosque image/i }),
    ).toBeInTheDocument()

    // After selecting a replacement, the new preview takes over.
    await user.upload(screen.getByLabelText(/mosque image/i), pngFile())
    expect(
      await screen.findByRole('img', { name: /selected image preview/i }),
    ).toBeInTheDocument()
  })

  it('clearing a new selection reverts to the existing image and revokes the URL', async () => {
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL')
    const user = userEvent.setup()
    render(<Harness existingImageUrl="https://cdn.example.com/current.jpg" />)

    await user.upload(screen.getByLabelText(/mosque image/i), pngFile())
    await screen.findByRole('img', { name: /selected image preview/i })

    await user.click(screen.getByRole('button', { name: /remove selected image/i }))

    expect(
      screen.getByRole('img', { name: /current mosque image/i }),
    ).toBeInTheDocument()
    expect(revokeSpy).toHaveBeenCalled()
    revokeSpy.mockRestore()
  })

  it('announces a validation error message', () => {
    render(<ImageUpload onChange={vi.fn()} error="Image must be 5 MB or smaller" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Image must be 5 MB or smaller')
  })
})
