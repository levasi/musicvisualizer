import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  exchangeGoogleCode,
  fetchGoogleUserInfo,
  buildAbsoluteRedirect,
  buildGoogleAuthPopupHtml,
  buildLoginErrorRedirect,
  getGoogleOAuthConfig,
  OAUTH_POPUP_COOKIE,
  OAUTH_REDIRECT_COOKIE,
  OAUTH_STATE_COOKIE,
  sanitizeAuthRedirect,
} from '@/lib/server/google-oauth'
import { isValidAuthAttemptId } from '@/lib/auth/google-popup'
import { findOrCreateGoogleUser } from '@/lib/server/google-user'
import { applySessionCookie, signSessionToken } from '@/lib/server/session'

function clearOAuthCookies(response: NextResponse) {
  response.cookies.delete(OAUTH_STATE_COOKIE)
  response.cookies.delete(OAUTH_REDIRECT_COOKIE)
  response.cookies.delete(OAUTH_POPUP_COOKIE)
  return response
}

/** Popup flow: a page that reports to the opener and closes. Otherwise: a redirect. */
function finishResponse(
  origin: string,
  attempt: string | null,
  result: { ok: true } | { ok: false; error: string },
  targetUrl: string,
) {
  const response = attempt
    ? new NextResponse(buildGoogleAuthPopupHtml(origin, attempt, result, targetUrl), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      })
    : NextResponse.redirect(targetUrl)
  return clearOAuthCookies(response)
}

function loginError(origin: string, attempt: string | null, message: string, redirect = '/') {
  return finishResponse(
    origin,
    attempt,
    { ok: false, error: message },
    buildLoginErrorRedirect(origin, message, redirect),
  )
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const { origin } = url
  const cookieStore = await cookies()

  const savedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value
  const redirect = sanitizeAuthRedirect(cookieStore.get(OAUTH_REDIRECT_COOKIE)?.value ?? '/')
  const popupCookie = cookieStore.get(OAUTH_POPUP_COOKIE)?.value
  const attempt = isValidAuthAttemptId(popupCookie) ? popupCookie : null

  const oauthError = url.searchParams.get('error')
  if (oauthError) {
    const message =
      oauthError === 'access_denied' ? 'Sign-in was cancelled' : 'Google sign-in failed'
    return loginError(origin, attempt, message, redirect)
  }

  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')

  if (!code || !state || !savedState || state !== savedState) {
    return loginError(origin, attempt, 'Invalid sign-in session. Please try again.', redirect)
  }

  try {
    const config = getGoogleOAuthConfig(origin)
    const tokens = await exchangeGoogleCode(config, code)
    const profile = await fetchGoogleUserInfo(tokens.access_token)
    const user = await findOrCreateGoogleUser(profile)

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      picture: user.picture,
    })
    const response = finishResponse(
      origin,
      attempt,
      { ok: true },
      buildAbsoluteRedirect(origin, redirect),
    )
    applySessionCookie(response, token)
    return response
  } catch (err) {
    console.error('Google OAuth callback failed:', err)
    const message = err instanceof Error ? err.message : 'Google sign-in failed. Please try again.'
    return loginError(
      origin,
      attempt,
      message.includes('Google') ? message : 'Google sign-in failed. Please try again.',
      redirect,
    )
  }
}
