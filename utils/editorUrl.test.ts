import { describe, expect, it } from 'vitest'
import { editorLoginRedirect } from '@/utils/editorUrl'

describe('editorLoginRedirect', () => {
  it('keeps the current path and query so OAuth returns to the same page', () => {
    expect(editorLoginRedirect('/editor', 'template=white-snow')).toBe(
      '/editor?template=white-snow',
    )
    expect(editorLoginRedirect('/editor', '?project=abc')).toBe('/editor?project=abc')
    expect(editorLoginRedirect('/docs', 'foo=1')).toBe('/docs?foo=1')
    expect(editorLoginRedirect('/')).toBe('/')
  })

  it('rejects open redirects', () => {
    expect(editorLoginRedirect('//evil.example')).toBe('/')
    expect(editorLoginRedirect('https://evil.example')).toBe('/')
  })
})
