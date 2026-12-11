import { describe, expect, it } from 'vitest'
import { buildGoogleAuthPopupHtml, sanitizeAuthRedirect } from '@/lib/server/google-oauth'
import {
  buildGoogleAuthStartUrl,
  createAuthAttemptId,
  GOOGLE_AUTH_CHANNEL,
  isGoogleAuthMessage,
  isValidAuthAttemptId,
} from '@/lib/auth/google-popup'

describe('sanitizeAuthRedirect', () => {
  it('keeps editor query params after Google OAuth', () => {
    expect(sanitizeAuthRedirect('/editor?template=white-snow')).toBe('/editor?template=white-snow')
  })

  it('rejects open redirects', () => {
    expect(sanitizeAuthRedirect('https://evil.example')).toBe('/')
    expect(sanitizeAuthRedirect('//evil.example')).toBe('/')
    expect(sanitizeAuthRedirect(null)).toBe('/')
  })

  it('rejects backslash and control-character tricks that browsers resolve off-site', () => {
    expect(sanitizeAuthRedirect('/\\evil.example')).toBe('/')
    expect(sanitizeAuthRedirect('/\\/evil.example/x')).toBe('/')
    expect(sanitizeAuthRedirect('/\t/evil.example')).toBe('/')
    expect(sanitizeAuthRedirect('/editor?next=a\\b')).toBe('/')
  })

  it('keeps ordinary in-site paths', () => {
    expect(sanitizeAuthRedirect('/docs/getting-started#intro')).toBe('/docs/getting-started#intro')
  })
})

describe('buildGoogleAuthPopupHtml', () => {
  const origin = 'https://app.example'
  const attempt = 'a'.repeat(32)

  it('reports success to the opener and falls back to the redirect target', () => {
    const html = buildGoogleAuthPopupHtml(origin, attempt, { ok: true }, `${origin}/editor`)
    expect(html).toContain(JSON.stringify(GOOGLE_AUTH_CHANNEL))
    expect(html).toContain(`"type":"mv:google-auth","attempt":"${attempt}","ok":true`)
    expect(html).toContain(`postMessage(message, "${origin}")`)
    expect(html).toContain(`location.replace("${origin}/editor")`)
  })

  it('escapes error text so it cannot break out of the script', () => {
    const html = buildGoogleAuthPopupHtml(
      origin,
      attempt,
      { ok: false, error: '</script><script>alert(1)</script>' },
      `${origin}/login`,
    )
    expect(html).not.toContain('</script><script>alert(1)')
    expect(html).toContain('\\u003c/script>')
  })
})

describe('isGoogleAuthMessage', () => {
  const attempt = createAuthAttemptId()

  it('accepts popup results and rejects anything else', () => {
    expect(isGoogleAuthMessage({ type: 'mv:google-auth', attempt, ok: true })).toBe(true)
    expect(isGoogleAuthMessage({ type: 'mv:google-auth', attempt, ok: false, error: 'x' })).toBe(
      true,
    )
    expect(isGoogleAuthMessage({ type: 'mv:google-auth', attempt, ok: false })).toBe(false)
    expect(isGoogleAuthMessage({ type: 'mv:google-auth', ok: true })).toBe(false)
    expect(isGoogleAuthMessage({ type: 'mv:google-auth', attempt: '1', ok: true })).toBe(false)
    expect(isGoogleAuthMessage({ type: 'other', attempt, ok: true })).toBe(false)
    expect(isGoogleAuthMessage(null)).toBe(false)
  })
})

describe('google auth attempt ids', () => {
  it('creates ids that pass validation and differ each time', () => {
    const a = createAuthAttemptId()
    expect(isValidAuthAttemptId(a)).toBe(true)
    expect(createAuthAttemptId()).not.toBe(a)
  })

  it('puts the attempt id in the popup start URL only', () => {
    expect(buildGoogleAuthStartUrl('/editor', 'x'.repeat(32))).toBe(
      `/api/auth/google?redirect=%2Feditor&popup=${'x'.repeat(32)}`,
    )
    expect(buildGoogleAuthStartUrl('/editor')).toBe('/api/auth/google?redirect=%2Feditor')
  })
})
