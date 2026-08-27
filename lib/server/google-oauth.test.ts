import { describe, expect, it } from 'vitest'
import { sanitizeAuthRedirect } from '@/lib/server/google-oauth'

describe('sanitizeAuthRedirect', () => {
  it('keeps editor query params after Google OAuth', () => {
    expect(sanitizeAuthRedirect('/editor?template=white-snow')).toBe(
      '/editor?template=white-snow',
    )
  })

  it('rejects open redirects', () => {
    expect(sanitizeAuthRedirect('https://evil.example')).toBe('/')
    expect(sanitizeAuthRedirect('//evil.example')).toBe('/')
    expect(sanitizeAuthRedirect(null)).toBe('/')
  })
})
