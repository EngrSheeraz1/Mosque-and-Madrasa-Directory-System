import bcrypt from 'bcryptjs';
import { AdminModel, type AdminDocument } from '../models/admin.model';

/**
 * Business logic for admin authentication. Services call Mongoose directly
 * (no repository layer, per the architecture).
 */

/** Look up an admin by (normalized) email, including the normally-hidden hash. */
export async function findAdminByEmailWithHash(email: string): Promise<AdminDocument | null> {
  return AdminModel.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
}

export function verifyPassword(plain: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(plain, passwordHash);
}

/**
 * Authenticate a credential pair. Returns the admin document on success or
 * `null` on any failure (unknown email OR wrong password) — the caller maps
 * both to the same generic 401 so email existence is never revealed.
 */
export async function authenticateAdmin(
  email: string,
  password: string,
): Promise<AdminDocument | null> {
  const admin = await findAdminByEmailWithHash(email);
  if (!admin) return null;

  const ok = await verifyPassword(password, admin.passwordHash);
  return ok ? admin : null;
}
