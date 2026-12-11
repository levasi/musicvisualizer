import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  exchangeGoogleCode,
  fetchGoogleUserInfo,
  buildAbsoluteRedirect,
  buildLoginErrorRedirect,
  getGoogleOAuthConfig,
  sanitizeAuthRedirect,
} from '@/lib/server/google-oauth'
import { findOrCreateGoogleUser } from '@/lib/server/google-user'
import { applySessionCookie, signSessionToken } from '@/lib/server/session'

const OAUTH_STATE_COOKIE = 'mv_oauth_state'
const OAUTH_REDIRECT_COOKIE = 'mv_oauth_redirect'

function loginErrorRedirect(origin: string, message: string, redirect = '/') {
  const response = NextResponse.redirect(buildLoginErrorRedirect(origin, message, redirect))
  response.cookies.delete(OAUTH_STATE_COOKIE)
  response.cookies.delete(OAUTH_REDIRECT_COOKIE)
  return response
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const { origin } = url
  const cookieStore = await cookies()

  const savedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value
  const redirect = sanitizeAuthRedirect(cookieStore.get(OAUTH_REDIRECT_COOKIE)?.value ?? '/')

  const oauthError = url.searchParams.get('error')
  if (oauthError) {
    const message =
      oauthError === 'access_denied' ? 'Sign-in was cancelled' : 'Google sign-in failed'
    return loginErrorRedirect(origin, message, redirect)
  }

  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')

  if (!code || !state || !savedState || state !== savedState) {
    return loginErrorRedirect(origin, 'Invalid sign-in session. Please try again.', redirect)
  }

  try {
    const config = getGoogleOAuthConfig(origin)
    const tokens = await exchangeGoogleCode(config, code)
    const profile = await fetchGoogleUserInfo(tokens.access_token)
    const user = findOrCreateGoogleUser(profile)

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      picture: user.picture,
    })
    const response = NextResponse.redirect(buildAbsoluteRedirect(origin, redirect))
    applySessionCookie(response, token)
    response.cookies.delete(OAUTH_STATE_COOKIE)
    response.cookies.delete(OAUTH_REDIRECT_COOKIE)
    return response
  } catch (err) {
    console.error('Google OAuth callback failed:', err)
    const message = err instanceof Error ? err.message : 'Google sign-in failed. Please try again.'
    return loginErrorRedirect(
      origin,
      message.includes('Google') ? message : 'Google sign-in failed. Please try again.',
      redirect,
    )
  }
}
