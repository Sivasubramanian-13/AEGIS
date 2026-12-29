import type { CookieOptions, Response } from 'express'
import { config } from '../config.js'

const isProduction = config.nodeEnv === 'production'

export const SESSION_COOKIE_NAME = 'aegis_session'
export const OAUTH_STATE_COOKIE_NAME = 'aegis_oauth_state'

// Cookies are intentionally same-site (SameSite=Lax) so they work reliably
// in mobile Safari and Chrome when the frontend and API share a registrable
// domain (same-origin proxy or api.<domain> custom domain).
export const sessionCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
}

export const oauthStateCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  maxAge: 10 * 60 * 1000,
  path: '/api/auth',
}

const sessionClearOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/',
}

const oauthStateClearOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/api/auth',
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE_NAME, sessionClearOptions)
}

export function clearOAuthStateCookie(res: Response) {
  res.clearCookie(OAUTH_STATE_COOKIE_NAME, oauthStateClearOptions)
}
