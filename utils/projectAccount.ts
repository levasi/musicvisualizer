import type { MusicVisualizerProject } from '~/types/project'
import type { StoredProjectMeta } from '~/utils/projectStore'

export async function saveProjectToAccount(
  project: MusicVisualizerProject,
): Promise<StoredProjectMeta> {
  const { project: saved } = await $fetch<{ project: StoredProjectMeta }>('/api/projects', {
    method: 'POST',
    body: { project },
  })
  return saved
}

export async function updateProjectInAccount(
  id: string,
  project: MusicVisualizerProject,
): Promise<StoredProjectMeta> {
  const { project: saved } = await $fetch<{ project: StoredProjectMeta }>(`/api/projects/${id}`, {
    method: 'PUT',
    body: { project },
  })
  return saved
}

export async function listAccountProjects(): Promise<StoredProjectMeta[]> {
  const { projects } = await $fetch<{ projects: StoredProjectMeta[] }>('/api/projects')
  return projects
}

export async function loadProjectFromAccount(id: string): Promise<MusicVisualizerProject> {
  const { project } = await $fetch<{ project: MusicVisualizerProject }>(`/api/projects/${id}`)
  return project
}

export async function renameProjectInAccount(id: string, name: string): Promise<StoredProjectMeta> {
  const { project } = await $fetch<{ project: StoredProjectMeta }>(`/api/projects/${id}`, {
    method: 'PATCH',
    body: { name },
  })
  return project
}

export async function deleteProjectFromAccount(id: string): Promise<void> {
  await $fetch(`/api/projects/${id}`, { method: 'DELETE' })
}
