/**
 * Admin auth contract — FROZEN at Backend Phase 2 (§18).
 *
 * `Admin` mirrors the backend response body exactly (`admin.toJSON()`): the
 * Mongo `_id`, profile fields, and timestamps. The password hash is never
 * included. Do not add an `id` alias — consume the backend shape as-is.
 */

/** Admin profile returned by `POST /admin/login` and `GET /admin/me`. */
export interface Admin {
  _id: string
  name: string
  email: string
  createdAt: string
  updatedAt: string
}

/** Credentials submitted to `POST /admin/login`. */
export interface LoginCredentials {
  email: string
  password: string
}
