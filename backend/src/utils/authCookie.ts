import type { CookieOptions, Response } from 'express';
import type { Env } from '../config/env';

/**
 * Cookie settings for the auth JWT:
 *  - httpOnly: true         → never readable by JS (no localStorage/token exposure)
 *  - secure: prod only      → allows plain-HTTP localhost in dev, HTTPS in prod
 *  - sameSite: 'lax'        → suitable for the same-site localhost setup
 *  - path: '/'              → sent to all API routes
 */
function baseCookieOptions(env: Env): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/',
  };
}

export function setAuthCookie(res: Response, env: Env, token: string, expiresAt: Date): void {
  res.cookie(env.COOKIE_NAME, token, {
    ...baseCookieOptions(env),
    expires: expiresAt, // aligned with the JWT expiry
  });
}

export function clearAuthCookie(res: Response, env: Env): void {
  // Options (except expiry) must match those used to set the cookie for the
  // browser to actually remove it.
  res.clearCookie(env.COOKIE_NAME, baseCookieOptions(env));
}
