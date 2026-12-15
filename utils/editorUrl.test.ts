// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { editorLoginRedirect, editorProjectPath, syncEditorProjectUrl } from '@/utils/editorUrl'
import {
  findDuplicateProjectName,
  projectNameSlug,
  projectNamesMatch,
  projectSlugIsShared,
} from '@/features/project/projectName'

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

describe('editor project URLs', () => {
  it('uses only the project name', () => {
    expect(editorProjectPath('Stars')).toBe('/editor/stars')
    expect(editorProjectPath('Winter Cassette mine')).toBe('/editor/winter-cassette-mine')
    expect(editorProjectPath('Café — Nuit!')).toBe('/editor/cafe-nuit')
    expect(editorProjectPath('  ')).toBe('/editor/untitled-project')
    expect(editorProjectPath('!!!')).toBe('/editor/untitled')
  })

  it('keeps letters in other scripts and emoji, percent-encoded in the path', () => {
    expect(projectNameSlug('Песня 2')).toBe('песня-2')
    expect(editorProjectPath('Песня')).toBe(`/editor/${encodeURIComponent('песня')}`)
    expect(projectNameSlug('🎵 Beats')).toBe('🎵-beats')
  })

  it('keeps vowel marks in scripts that use them, so different words stay different', () => {
    expect(projectNameSlug('काल')).not.toBe(projectNameSlug('कल'))
    expect(projectNamesMatch('काल', 'कल')).toBe(false)
  })

  it('does not cut long names, so names that differ late stay different', () => {
    const base = 'Live session recording at the Blue Note club, part'
    expect(projectNamesMatch(`${base} 1 (raw)`, `${base} 2 (raw)`)).toBe(false)
  })

  it('treats names that share a URL as the same name', () => {
    expect(projectNamesMatch('Stars', ' stars ')).toBe(true)
    expect(projectNamesMatch('Stars', 'Stars!')).toBe(true)
    expect(projectNamesMatch('Stars', 'Stars (2)')).toBe(false)
  })

  it('syncs the open project into the path and drops old query params', () => {
    window.history.replaceState(null, '', '/editor?project=55cd04e4-79de-401f-9e70-1050905151df')
    syncEditorProjectUrl({ id: 'p1', name: 'Stars' })
    expect(window.location.pathname + window.location.search).toBe('/editor/stars')

    syncEditorProjectUrl({ id: 'p1', name: 'Stars', byId: true })
    expect(window.location.pathname + window.location.search).toBe('/editor?project=p1')

    syncEditorProjectUrl(null, 'white-snow')
    expect(window.location.pathname + window.location.search).toBe('/editor?template=white-snow')
  })
})

describe('names saved before URLs were name-based', () => {
  // Legacy data: two projects whose names differ in text but share the URL /editor/stars.
  const projects = [
    { id: 'a', name: 'Stars', kind: 'project' as const },
    { id: 'b', name: 'Stars!', kind: 'project' as const },
    { id: 't', name: 'Stars', kind: 'template' as const },
  ]

  it('still lets either project be saved under its own name', () => {
    expect(findDuplicateProjectName(projects, 'Stars!', { excludeId: 'b' })).toBeUndefined()
    expect(findDuplicateProjectName(projects, 'Stars', { excludeId: 'a' })).toBeUndefined()
  })

  it('rejects new names and renames that would add to the clash', () => {
    expect(findDuplicateProjectName(projects, 'stars?')?.id).toBe('a')
    expect(findDuplicateProjectName(projects, 'Stars', { excludeId: 'b' })?.id).toBe('a')
  })

  it('reports the shared URL so the editor links those projects by id', () => {
    expect(projectSlugIsShared(projects, 'a', 'Stars')).toBe(true)
    expect(projectSlugIsShared(projects, 't', 'Stars', 'template')).toBe(false)
    expect(projectSlugIsShared([projects[0]], 'a', 'Stars')).toBe(false)
  })
})
