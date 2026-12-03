import jwt from 'jsonwebtoken';
import type { Env } from '../config/env';

/**
 * JWT helpers for the admin session. The token carries only the admin id in
 * `sub`; it is stored exclusively in an HTTP-only cookie (never localStorage).
 */

export interface AuthTokenPayload {
  sub: string;
}

export interface SignedAuthToken {
  token: string;
  /** Absolute expiry, derived from the token's `exp` claim, for cookie alignment. */
  expiresAt: Date;
}

export function signAuthToken(env: Env, adminId: string): SignedAuthToken {
  const options: jwt.SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    // Pin the HMAC algorithm explicitly (defense-in-depth against algorithm
    // confusion). HS256 is already the default for a string secret, so this is
    // a no-op for existing tokens.
    algorithm: 'HS256',
  };
  const token = jwt.sign({ sub: adminId }, env.JWT_SECRET, options);

  const decoded = jwt.decode(token);
  const exp =
    decoded && typeof decoded === 'object' && typeof decoded.exp === 'number' ? decoded.exp : null;
  const expiresAt = exp !== null ? new Date(exp * 1000) : new Date(Date.now() + 24 * 60 * 60 * 1000);

  return { token, expiresAt };
}

/**
 * Verify a token. Throws (JsonWebTokenError / TokenExpiredError) on any invalid
 * or expired token. Returns a normalized payload with a string `sub`.
 */
export function verifyAuthToken(env: Env, token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });

  if (typeof decoded === 'string' || decoded.sub === undefined) {
    throw new jwt.JsonWebTokenError('Malformed token payload');
  }

  return { sub: String(decoded.sub) };
}
