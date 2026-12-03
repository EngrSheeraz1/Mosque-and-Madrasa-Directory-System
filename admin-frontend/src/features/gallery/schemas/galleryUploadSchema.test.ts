import { describe, expect, it } from 'vitest'
import {
  MAX_CAPTION_LENGTH,
  MAX_IMAGE_BYTES,
  captionError,
  galleryFileError,
} from './galleryUploadSchema'

function fileOfType(type: string, size = 1024): File {
  const file = new File([new Uint8Array(1)], 'image', { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

describe('galleryUploadSchema — captionError', () => {
  it('accepts an empty caption', () => {
    expect(captionError('')).toBeUndefined()
  })

  it('accepts a caption at the maximum length', () => {
    expect(captionError('x'.repeat(MAX_CAPTION_LENGTH))).toBeUndefined()
  })

  it('rejects a caption over the maximum length', () => {
    expect(captionError('x'.repeat(MAX_CAPTION_LENGTH + 1))).toMatch(/at most 300/i)
  })
})

describe('galleryUploadSchema — galleryFileError', () => {
  it('accepts JPEG, PNG, and WebP within the size limit', () => {
    expect(galleryFileError(fileOfType('image/jpeg'))).toBeUndefined()
    expect(galleryFileError(fileOfType('image/png'))).toBeUndefined()
    expect(galleryFileError(fileOfType('image/webp'))).toBeUndefined()
  })

  it('rejects an unsupported MIME type', () => {
    expect(galleryFileError(fileOfType('image/gif'))).toMatch(/JPEG, PNG, or WebP/i)
  })

  it('rejects a file larger than 5 MB', () => {
    expect(galleryFileError(fileOfType('image/png', MAX_IMAGE_BYTES + 1))).toMatch(
      /5 MB or smaller/i,
    )
  })
})
