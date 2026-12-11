import { randomBytes } from 'node:crypto'
import { ApiError } from './api-error'
import { buildGoogleOAuthRedirectUri } from '@/lib/site-config'

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo'

export interface GoogleOAuthConfig {
  clientId: string
  clientSecret: string
  redirectUri: string
}

export interface GoogleTokenResponse {
  access_token: string
  token_type: string
  expires_in: number
}

export interface GoogleUserInfo {
  sub: string
  email: string
  email_verified?: boolean
  name?: string
  picture?: string
}

export function isGoogleAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim())
}

export function getGoogleOAuthConfig(origin: string): GoogleOAuthConfig {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) {
    throw new ApiError(500, 'Google sign-in is not configured')
  }

  return {
    clientId,
    clientSecret,
    redirectUri: buildGoogleOAuthRedirectUri(origin),
  }
}

export function createOAuthState(): string {
  return randomBytes(32).toString('hex')
}

export function buildGoogleAuthUrl(config: GoogleOAuthConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
    access_type: 'online',
  })
  return `${GOOGLE_AUTH_URL}?${params.toString()}`
}

export async function exchangeGoogleCode(
  config: GoogleOAuthConfig,
  code: string,
): Promise<GoogleTokenResponse> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
    }),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    console.error('Google token exchange failed:', res.status, detail)
    const message =
      detail.includes('redirect_uri_mismatch')
        ? 'Google redirect URI mismatch — add the callback URL in Google Cloud Console'
        : 'Google sign-in failed'
    throw new ApiError(401, message)
  }

  return res.json() as Promise<GoogleTokenResponse>
}

export async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleUserInfo> {
  const res = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (!res.ok) {
    throw new ApiError(401, 'Failed to fetch Google profile')
  }

  const data = (await res.json()) as GoogleUserInfo
  if (!data.sub || !data.email) {
    throw new ApiError(401, 'Google account is missing required profile data')
  }
  if (data.email_verified === false) {
    throw new ApiError(401, 'Google email is not verified')
  }

  return data
}

const REDIRECT_CHECK_BASE = 'http://redirect-check.invalid'

/**
 * Only same-site paths. Browsers read `\` as `/`, so `/\evil.example` would leave the
 * site: reject backslashes and control characters, then confirm the resolved origin.
 */
export function sanitizeAuthRedirect(path: string | null): string {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return '/'
  if (/[\\\x00-\x1f]/.test(path)) return '/'
  try {
    if (new URL(path, REDIRECT_CHECK_BASE).origin !== REDIRECT_CHECK_BASE) return '/'
  } catch {
    return '/'
  }
  return path
}

/** Next.js 15+ requires absolute URLs in NextResponse.redirect(). */
export function buildAbsoluteRedirect(origin: string, path: string): string {
  return new URL(sanitizeAuthRedirect(path), origin).href
}

export function buildLoginErrorRedirect(origin: string, message: string, redirect = '/') {
  const params = new URLSearchParams({
    error: message,
    redirect: sanitizeAuthRedirect(redirect),
  })
  return new URL(`/login?${params.toString()}`, origin).href
}
