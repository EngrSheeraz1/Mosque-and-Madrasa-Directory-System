/** A gallery image as returned by `GET /api/mosques/:id/gallery`. */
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

/** Gallery response envelope. */
export interface GalleryResponse {
  data: GalleryImage[]
}
