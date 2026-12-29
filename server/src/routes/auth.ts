
import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { google } from 'googleapis'
import {
  getGoogleAuth,
  setGoogleTokens,
} from '../services/googleSheets.js'

import {
  createAuthSession,
  validateAuthSession,
  revokeAuthSession,
} from '../services/authSessions.js'
import { config } from '../config.js'
import {
  SESSION_COOKIE_NAME,
  OAUTH_STATE_COOKIE_NAME,
  sessionCookieOptions,
  oauthStateCookieOptions,
  clearSessionCookie,
  clearOAuthStateCookie,
} from '../lib/cookies.js'

const router = Router()

const tokenPath = path.resolve(
  process.cwd(),
  'data',
  'google-tokens.json'
)

const scopes = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
]

function getClientRedirect(path = '/app') {
  return `${config.clientUrl}${path}`
}

// Start Google login
router.get('/google', async (req, res) => {
  // If this browser already has a valid session, go straight to the app
  // instead of starting another Google consent round-trip.
  const existingToken = req.cookies?.[SESSION_COOKIE_NAME]
  if (existingToken) {
    try {
      const existingSession = await validateAuthSession(existingToken)
      if (existingSession) {
        return res.redirect(getClientRedirect('/app'))
      }
      clearSessionCookie(res)
    } catch (error) {
      console.error('Existing session check failed:', error)
    }
  }

  const state = randomBytes(32).toString('hex')

  res.cookie(OAUTH_STATE_COOKIE_NAME, state, oauthStateCookieOptions)

  const auth = getGoogleAuth()
  const hasRefreshToken = Boolean(auth.credentials?.refresh_token)

  const authUrl = auth.generateAuthUrl({
    access_type: 'offline',
    prompt: hasRefreshToken ? 'select_account' : 'consent',
    include_granted_scopes: true,
    scope: scopes,
    state,
  })

  return res.redirect(authUrl)
})

// Google OAuth callback
router.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query
    const savedState = req.cookies?.[OAUTH_STATE_COOKIE_NAME]

    clearOAuthStateCookie(res)

    if (error) {
      return res.status(400).send('Google authorization was denied.')
    }

    if (
      typeof state !== 'string' ||
      typeof savedState !== 'string' ||
      state !== savedState ||
      typeof code !== 'string'
    ) {
      return res.status(400).send(
        'Invalid OAuth state or authorization code.'
      )
    }

    const auth = getGoogleAuth()
    // Capture the stored refresh token before getToken() mutates credentials.
    const existingRefreshToken = auth.credentials?.refresh_token
    const { tokens } = await auth.getToken(code)

    if (!tokens.id_token) {
      return res.status(401).send(
        'Google account verification failed.'
      )
    }

    const ticket = await auth.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    })

    const payload = ticket.getPayload()
    const email = payload?.email
    const allowedEmail = process.env.ALLOWED_GOOGLE_EMAIL

    if (
      !payload?.sub ||
      !email ||
      !payload.email_verified ||
      !allowedEmail ||
      email.toLowerCase() !== allowedEmail.toLowerCase()
    ) {
      return res.status(403).send(
        'This Google account is not authorized.'
      )
    }

    // Save shared Google credentials.
    // Preserve an existing refresh token if Google omits a new one.
    const sharedTokens = {
      ...tokens,
      refresh_token:
        tokens.refresh_token || existingRefreshToken,
    }

    if (!sharedTokens.refresh_token) {
      return res.status(400).send(
        'Refresh token missing. Please reconnect Google.'
      )
    }

    setGoogleTokens(sharedTokens)

    await mkdir(path.dirname(tokenPath), {
      recursive: true,
    })

    await writeFile(
      tokenPath,
      JSON.stringify(sharedTokens, null, 2),
      { mode: 0o600 }
    )

    // Create an independent session for this browser.
    const sessionToken = await createAuthSession(
      payload.sub,
      email
    )

    res.cookie(SESSION_COOKIE_NAME, sessionToken, sessionCookieOptions)

    res.set('Cache-Control', 'no-store')
    return res.redirect(getClientRedirect('/app'))
  } catch (error) {
    console.error('Google OAuth error:', error)

    return res.status(500).send(
      'Google authentication failed.'
    )
  }
})

// Check current browser session
router.get('/me', async (req, res) => {
  res.set('Cache-Control', 'no-store')

  const token = req.cookies?.[SESSION_COOKIE_NAME]

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not signed in',
    })
  }

  try {
    const session = await validateAuthSession(token)

    if (!session) {
      clearSessionCookie(res)
      return res.status(401).json({
        success: false,
        message: 'Session expired or invalid',
      })
    }

    const fallbackName = session.email.split('@')[0] || session.email
    const user = {
      name: fallbackName as string,
      email: session.email as string,
      picture: '' as string,
    }

    // Fetch Google profile when the shared Google credentials are available.
    // A profile lookup failure must not invalidate an otherwise valid session.
    try {
      const auth = getGoogleAuth()
      if (auth.credentials?.access_token || auth.credentials?.refresh_token) {
        const oauth2 = google.oauth2({ version: 'v2', auth })
        const response = await oauth2.userinfo.get()
        const profile = response.data

        if (
          profile.email &&
          profile.email.toLowerCase() !== session.email.toLowerCase()
        ) {
          return res.status(403).json({
            success: false,
            message: 'Unauthorized account',
          })
        }

        if (profile.email) {
          user.name = profile.name || fallbackName
          user.email = profile.email
          user.picture = profile.picture || ''
        }
      }
    } catch (profileError) {
      console.error('Google profile lookup failed:', profileError)
    }

    return res.json({
      success: true,
      user,
    })
  } catch (error) {
    console.error('Auth check error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to verify session',
    })
  }
})

// Sign out only the current browser
router.post('/logout', async (req, res) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME]

    if (token) {
      await revokeAuthSession(token)
    }

    clearSessionCookie(res)

    return res.json({
      success: true,
      message: 'Signed out from this browser.',
    })
  } catch (error) {
    console.error('Logout error:', error)

    return res.status(500).json({
      success: false,
      message: 'Unable to sign out.',
    })
  }
})

export default router
