import { z } from 'zod'

/**
 * Client-side login validation (UX only — the backend remains the authority).
 * Mirrors the fields the login endpoint expects: email + password.
 */
export const loginSchema = z.object({
  email: z.email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export type LoginFormValues = z.infer<typeof loginSchema>
