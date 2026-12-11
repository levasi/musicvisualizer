import { randomBytes } from 'node:crypto'
import { ApiError } from './api-error'
import { buildGoogleOAuthRedirectUri } from '@/lib/site-config'
import {
  GOOGLE_AUTH_CHANNEL,
  GOOGLE_AUTH_MESSAGE_TYPE,
  type GoogleAuthMessage,
} from '@/lib/auth/google-popup'

export const OAUTH_STATE_COOKIE = 'mv_oauth_state'
export const OAUTH_REDIRECT_COOKIE = 'mv_oauth_redirect'
/** Set when sign-in started in a popup, so the callback answers with a closing page. */
export const OAUTH_POPUP_COOKIE = 'mv_oauth_popup'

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
    const message = detail.includes('redirect_uri_mismatch')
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

/** Serialize for an inline <script>: JSON with `<` escaped so it cannot close the tag. */
function toScriptLiteral(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

export type GoogleAuthPopupResult = { ok: true } | { ok: false; error: string }

/**
 * Page served to the OAuth popup once sign-in finishes: tells the opener the result,
 * then closes. If the window cannot close (e.g. it was opened as a tab), it falls back
 * to the same page the full-redirect flow would have shown.
 */
export function buildGoogleAuthPopupHtml(
  origin: string,
  attempt: string,
  result: GoogleAuthPopupResult,
  fallbackUrl: string,
): string {
  const message: GoogleAuthMessage = result.ok
    ? { type: GOOGLE_AUTH_MESSAGE_TYPE, attempt, ok: true }
    : { type: GOOGLE_AUTH_MESSAGE_TYPE, attempt, ok: false, error: result.error }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${result.ok ? 'Signed in' : 'Sign-in failed'}</title>
<style>.oauth-popup-status{font-family:system-ui,sans-serif;background:#0a0a0a;color:#e5e5e5;display:grid;place-items:center;min-height:100vh;margin:0}</style>
</head>
<body class="oauth-popup-status">
<p>${result.ok ? 'Signed in. You can close this window.' : 'Sign-in failed. You can close this window.'}</p>
<script>
(function () {
  var message = ${toScriptLiteral(message)};
  try { var channel = new BroadcastChannel(${toScriptLiteral(GOOGLE_AUTH_CHANNEL)}); channel.postMessage(message); channel.close(); } catch (e) {}
  try { if (window.opener && !window.opener.closed) window.opener.postMessage(message, ${toScriptLiteral(origin)}); } catch (e) {}
  window.close();
  setTimeout(function () { location.replace(${toScriptLiteral(fallbackUrl)}); }, 600);
})();
</script>
</body>
</html>`
}
