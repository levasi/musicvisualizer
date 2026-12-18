import type { MusicVisualizerProject } from '~/types/project'
import type { ProjectKind, PublishTemplateCatalog } from '~/types/template'
import type { StoredProjectMeta } from '~/features/project/projectStore'
import { uploadProjectAssets } from '~/features/project/uploadProjectAssets'

export interface SaveAccountOptions {
  kind?: ProjectKind
  sourceTemplateId?: string | null
}

export async function saveProjectToAccount(
  project: MusicVisualizerProject,
  options: SaveAccountOptions = {},
): Promise<StoredProjectMeta> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      project: await uploadProjectAssets(project),
      kind: options.kind ?? 'project',
      sourceTemplateId: options.sourceTemplateId ?? null,
    }),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Save failed')
  const { project: saved } = await res.json()
  return saved
}

export async function updateProjectInAccount(
  id: string,
  project: MusicVisualizerProject,
  options: SaveAccountOptions = {},
): Promise<StoredProjectMeta> {
  const res = await fetch(`/api/projects/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      project: await uploadProjectAssets(project),
      kind: options.kind ?? 'project',
      sourceTemplateId: options.sourceTemplateId ?? null,
    }),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Update failed')
  const { project: saved } = await res.json()
  return saved
}

export async function listAccountProjects(): Promise<StoredProjectMeta[]> {
  const res = await fetch('/api/projects')
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'List failed')
  const { projects } = await res.json()
  return projects
}

export async function listAccountTemplates(): Promise<StoredProjectMeta[]> {
  const res = await fetch('/api/templates')
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'List failed')
  const { templates } = await res.json()
  return templates
}

export async function loadProjectFromAccount(id: string): Promise<MusicVisualizerProject> {
  const res = await fetch(`/api/projects/${id}`)
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Load failed')
  const { project } = await res.json()
  return project
}

export async function loadAccountEntry(id: string): Promise<{
  project: MusicVisualizerProject
  meta: StoredProjectMeta
}> {
  const projectRes = await fetch(`/api/projects/${id}`)
  if (projectRes.ok) {
    const data = await projectRes.json()
    return {
      project: data.project,
      meta: data.meta ?? {
        id,
        name: data.project.name,
        savedAt: data.project.savedAt,
        kind: 'project',
        sourceTemplateId: null,
      },
    }
  }

  const templateRes = await fetch(`/api/templates/${id}`)
  if (!templateRes.ok) {
    throw new Error((await templateRes.json()).statusMessage ?? 'Load failed')
  }
  const data = await templateRes.json()
  return { project: data.project, meta: data.template }
}

export async function saveTemplateToAccount(
  project: MusicVisualizerProject,
  options: {
    sourceTemplateId?: string | null
    /** When set, publish the template to the public homepage catalog (admin only). */
    catalog?: PublishTemplateCatalog
  } = {},
): Promise<StoredProjectMeta> {
  const stripped = await uploadProjectAssets({ ...project, audio: null })
  const publish = Boolean(options.catalog)
  const res = await fetch('/api/templates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      project: stripped,
      sourceTemplateId: options.sourceTemplateId ?? null,
      publish,
      ...(options.catalog ? { catalog: options.catalog } : {}),
    }),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Save failed')
  const { template } = await res.json()
  return template
}

export async function renameProjectInAccount(id: string, name: string): Promise<StoredProjectMeta> {
  const res = await fetch(`/api/projects/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Rename failed')
  const { project } = await res.json()
  return project
}

export async function deleteProjectFromAccount(id: string): Promise<void> {
  const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Delete failed')
}
