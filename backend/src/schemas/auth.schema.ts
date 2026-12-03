import { z } from 'zod';

/**
 * Login request schema (edge validation). Email is normalized to lowercase so
 * it matches the stored, lowercased admin email. Password presence only — the
 * actual credential check happens in the service with a generic 401 on failure.
 */
export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email('A valid email is required'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export type LoginInput = z.infer<typeof loginSchema>['body'];
