import { projectNameSlug } from '@/features/project/projectName'

export const EDITOR_PATH = '/editor'

/** Editor path for a saved project: /editor/<name slug>. Names are unique per account. */
export function editorProjectPath(name: string): string {
  return `${EDITOR_PATH}/${encodeURIComponent(projectNameSlug(name))}`
}

/** Keep the editor URL in sync with the loaded/saved project so refresh restores it. */
export function syncEditorProjectUrl(
  /** `byId` links with ?project=<id>: for templates and for names whose URL another project shares. */
  project: { id: string; name: string; byId?: boolean } | null,
  templateId?: string | null,
  catalogId?: string | null,
  editTemplate = false,
): void {
  if (typeof window === 'undefined') return

  const url = new URL(window.location.href)
  const path = project && !project.byId ? editorProjectPath(project.name) : EDITOR_PATH

  if (project) {
    if (project.byId) url.searchParams.set('project', project.id)
    else url.searchParams.delete('project')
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

/** Post-OAuth return path: stay on the page where sign-in started (path + query). */
export function editorLoginRedirect(pathname: string, search = ''): string {
  if (!pathname.startsWith('/') || pathname.startsWith('//')) return '/'
  const query = search.startsWith('?') ? search : search ? `?${search}` : ''
  const next = `${pathname}${query}`
  if (!next.startsWith('/') || next.startsWith('//')) return '/'
  return next
}
