import type { MusicVisualizerProject } from '~/types/project'
import type { StoredProjectMeta } from '~/utils/projectStore'

export async function saveProjectToAccount(
  project: MusicVisualizerProject,
): Promise<StoredProjectMeta> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ project }),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Save failed')
  const { project: saved } = await res.json()
  return saved
}

export async function updateProjectInAccount(
  id: string,
  project: MusicVisualizerProject,
): Promise<StoredProjectMeta> {
  const res = await fetch(`/api/projects/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ project }),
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

export async function loadProjectFromAccount(id: string): Promise<MusicVisualizerProject> {
  const res = await fetch(`/api/projects/${id}`)
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Load failed')
  const { project } = await res.json()
  return project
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
