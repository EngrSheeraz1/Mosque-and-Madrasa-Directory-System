import axios from 'axios'
import { API_URL } from './env'

/**
 * The single shared Axios instance for the public user frontend.
 *
 * - `baseURL` comes from `VITE_API_URL` (see .env.example / shared/lib/env.ts);
 *   it falls back to the local dev backend so the app runs without an env file.
 * - This is the PUBLIC app: it sends **no** credentials/cookies and installs
 *   **no** auth interceptors. That behavior belongs to admin-frontend only
 *   (PLAN.md §10.1).
 */
export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})
