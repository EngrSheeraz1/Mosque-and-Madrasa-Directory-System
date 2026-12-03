/**
 * Gallery image — FROZEN Backend Phase 6 contract (a separate collection).
 * `publicId` is present in the payload but is NEVER shown in the UI.
 */
export interface GalleryImage {
  _id: string
  mosqueId: string
  image: {
    url: string
    publicId: string
  }
  caption?: string
  createdAt: string
  updatedAt: string
}
