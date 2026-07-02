export const PRODUCTION_SITE_URL = 'https://musicvisualizer-one.vercel.app'

export const GOOGLE_OAUTH_CALLBACK_PATH = '/api/auth/google/callback'

/** Register every URI in Google Cloud Console → OAuth client → Authorized redirect URIs. */
export const GOOGLE_OAUTH_REDIRECT_URIS = [
  'http://localhost:3000/api/auth/google/callback',
  `${PRODUCTION_SITE_URL}/api/auth/google/callback`,
] as const

export function buildGoogleOAuthRedirectUri(origin: string) {
  return `${origin.replace(/\/$/, '')}${GOOGLE_OAUTH_CALLBACK_PATH}`
}
