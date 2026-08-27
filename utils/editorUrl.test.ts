import { describe, expect, it } from 'vitest'
import { editorLoginRedirect } from '@/utils/editorUrl'

describe('editorLoginRedirect', () => {
  it('keeps the editor path and query so OAuth returns to the same project', () => {
    expect(editorLoginRedirect('/editor', 'template=white-snow')).toBe(
      '/editor?template=white-snow',
    )
    expect(editorLoginRedirect('/editor', '?project=abc')).toBe('/editor?project=abc')
  })

  it('falls back to /editor from other routes', () => {
    expect(editorLoginRedirect('/docs', 'foo=1')).toBe('/editor')
    expect(editorLoginRedirect('/editor')).toBe('/editor')
  })
})
