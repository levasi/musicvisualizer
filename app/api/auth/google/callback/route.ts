import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  exchangeGoogleCode,
  fetchGoogleUserInfo,
  buildLoginErrorRedirect,
  getGoogleOAuthConfig,
  sanitizeAuthRedirect,
} from '@/lib/server/google-oauth'
import { findOrCreateGoogleUser } from '@/lib/server/google-user'
import { setSessionCookie, signSessionToken } from '@/lib/server/session'

const OAUTH_STATE_COOKIE = 'mv_oauth_state'
const OAUTH_REDIRECT_COOKIE = 'mv_oauth_redirect'

function loginErrorRedirect(message: string, redirect = '/') {
  return NextResponse.redirect(buildLoginErrorRedirect(message, redirect))
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const cookieStore = await cookies()

  const savedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value
  const redirect = sanitizeAuthRedirect(cookieStore.get(OAUTH_REDIRECT_COOKIE)?.value ?? '/')

  cookieStore.delete(OAUTH_STATE_COOKIE)
  cookieStore.delete(OAUTH_REDIRECT_COOKIE)

  const oauthError = url.searchParams.get('error')
  if (oauthError) {
    const message =
      oauthError === 'access_denied' ? 'Sign-in was cancelled' : 'Google sign-in failed'
    return loginErrorRedirect(message, redirect)
  }

  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')

  if (!code || !state || !savedState || state !== savedState) {
    return loginErrorRedirect('Invalid sign-in session. Please try again.', redirect)
  }

  try {
    const config = getGoogleOAuthConfig(url.origin)
    const tokens = await exchangeGoogleCode(config, code)
    const profile = await fetchGoogleUserInfo(tokens.access_token)
    const user = findOrCreateGoogleUser(profile)

    const token = await signSessionToken({ sub: user.id, email: user.email })
    await setSessionCookie(token)

    return NextResponse.redirect(redirect)
  } catch {
    return loginErrorRedirect('Google sign-in failed. Please try again.', redirect)
  }
}
