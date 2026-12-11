import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { handleApiError } from '@/lib/server/handler'
import {
  buildGoogleAuthPopupHtml,
  buildGoogleAuthUrl,
  buildLoginErrorRedirect,
  createOAuthState,
  getGoogleOAuthConfig,
  OAUTH_POPUP_COOKIE,
  OAUTH_REDIRECT_COOKIE,
  OAUTH_STATE_COOKIE,
  sanitizeAuthRedirect,
} from '@/lib/server/google-oauth'
import { isValidAuthAttemptId } from '@/lib/auth/google-popup'

const OAUTH_COOKIE_MAX_AGE = 60 * 10

const OAUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: OAUTH_COOKIE_MAX_AGE,
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const redirect = sanitizeAuthRedirect(searchParams.get('redirect'))
  const popupParam = searchParams.get('popup')
  // Popup flow only with a well-formed attempt id; anything else uses the redirect flow.
  const attempt = isValidAuthAttemptId(popupParam) ? popupParam : null

  try {
    const config = getGoogleOAuthConfig(origin)
    const state = createOAuthState()

    const response = NextResponse.redirect(buildGoogleAuthUrl(config, state))
    response.cookies.set(OAUTH_STATE_COOKIE, state, OAUTH_COOKIE_OPTIONS)
    response.cookies.set(OAUTH_REDIRECT_COOKIE, redirect, OAUTH_COOKIE_OPTIONS)
    if (attempt) {
      response.cookies.set(OAUTH_POPUP_COOKIE, attempt, OAUTH_COOKIE_OPTIONS)
    } else {
      response.cookies.delete(OAUTH_POPUP_COOKIE)
    }
    return response
  } catch (err) {
    if (err instanceof ApiError) {
      const loginUrl = buildLoginErrorRedirect(origin, err.message, redirect)
      if (attempt) {
        return new NextResponse(
          buildGoogleAuthPopupHtml(origin, attempt, { ok: false, error: err.message }, loginUrl),
          { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
        )
      }
      return NextResponse.redirect(loginUrl)
    }
    return handleApiError(err)
  }
}
