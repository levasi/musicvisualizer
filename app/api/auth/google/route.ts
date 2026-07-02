import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { handleApiError } from '@/lib/server/handler'
import {
  buildGoogleAuthUrl,
  buildLoginErrorRedirect,
  createOAuthState,
  getGoogleOAuthConfig,
  sanitizeAuthRedirect,
} from '@/lib/server/google-oauth'

const OAUTH_STATE_COOKIE = 'mv_oauth_state'
const OAUTH_REDIRECT_COOKIE = 'mv_oauth_redirect'
const OAUTH_COOKIE_MAX_AGE = 60 * 10

export async function GET(request: Request) {
  try {
    const { searchParams, origin } = new URL(request.url)
    const redirect = sanitizeAuthRedirect(searchParams.get('redirect'))
    const config = getGoogleOAuthConfig(origin)
    const state = createOAuthState()

    const cookieStore = await cookies()
    cookieStore.set(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: OAUTH_COOKIE_MAX_AGE,
    })
    cookieStore.set(OAUTH_REDIRECT_COOKIE, redirect, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: OAUTH_COOKIE_MAX_AGE,
    })

    return NextResponse.redirect(buildGoogleAuthUrl(config, state))
  } catch (err) {
    const { searchParams } = new URL(request.url)
    const redirect = sanitizeAuthRedirect(searchParams.get('redirect'))
    if (err instanceof ApiError) {
      return NextResponse.redirect(buildLoginErrorRedirect(err.message, redirect))
    }
    return handleApiError(err)
  }
}
