/** Keep the editor URL in sync with the loaded/saved project so refresh restores it. */
export function syncEditorProjectUrl(
  projectId: string | null,
  templateId?: string | null,
  catalogId?: string | null,
  editTemplate = false,
): void {
  if (typeof window === 'undefined') return

  const url = new URL(window.location.href)
  const path = url.pathname

  if (projectId) {
    url.searchParams.set('project', projectId)
    url.searchParams.delete('template')
    url.searchParams.delete('catalog')
  } else if (catalogId) {
    url.searchParams.set('catalog', catalogId)
    url.searchParams.delete('project')
    url.searchParams.delete('template')
  } else if (templateId) {
    url.searchParams.set('template', templateId)
    url.searchParams.delete('project')
    url.searchParams.delete('catalog')
  } else {
    url.searchParams.delete('project')
    url.searchParams.delete('template')
    url.searchParams.delete('catalog')
  }

  if (editTemplate) {
    url.searchParams.set('editTemplate', '1')
  } else {
    url.searchParams.delete('editTemplate')
  }

  const next = `${path}${url.search}${url.hash}`
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (next !== current) {
    window.history.replaceState(null, '', next)
  }
}

/** Post-OAuth return path: stay on the current editor URL (including template/project query). */
export function editorLoginRedirect(pathname: string, search = ''): string {
  if (!pathname.startsWith('/editor')) return '/editor'
  const query = search.startsWith('?') ? search : search ? `?${search}` : ''
  const next = `${pathname}${query}`
  if (!next.startsWith('/') || next.startsWith('//')) return '/editor'
  return next
}
