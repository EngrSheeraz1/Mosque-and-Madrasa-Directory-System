/**
 * A file chosen for upload plus its (optional) caption. `caption` is the raw
 * input; trimming and empty→null normalization happen in the FormData builder.
 */
export interface GalleryUploadItem {
  file: File
  caption?: string
}

/** Parameters for a single batch (all-or-nothing) gallery upload. */
export interface UploadGalleryParams {
  mosqueId: string
  items: GalleryUploadItem[]
}

/**
 * A locally selected image in the uploader UI. `previewUrl` is an object URL
 * that MUST be revoked on removal/unmount. `id` is a stable local key so caption
 * inputs and removal stay aligned to the correct file.
 */
export interface SelectedImage {
  id: string
  file: File
  previewUrl: string
  caption: string
}
