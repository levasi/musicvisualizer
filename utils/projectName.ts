import type { StoredProjectMeta } from '@/utils/projectStore'

export const FALLBACK_PROJECT_NAME = 'Untitled project'

export function normalizeProjectName(name: string): string {
  const trimmed = name.trim()
  return trimmed || FALLBACK_PROJECT_NAME
}

export function projectNamesMatch(a: string, b: string): boolean {
  return normalizeProjectName(a).toLowerCase() === normalizeProjectName(b).toLowerCase()
}

export function findDuplicateProjectName(
  projects: StoredProjectMeta[],
  name: string,
  options: { excludeId?: string | null; kind?: 'project' | 'template' } = {},
): StoredProjectMeta | undefined {
  const kind = options.kind ?? 'project'
  return projects.find(
    (entry) =>
      entry.id !== options.excludeId &&
      (entry.kind ?? 'project') === kind &&
      projectNamesMatch(entry.name, name),
  )
}

export function duplicateProjectNameMessage(name: string): string {
  return `A project named “${normalizeProjectName(name)}” already exists. Choose a different name.`
}

export function suggestUniqueProjectName(
  projects: StoredProjectMeta[],
  baseName: string,
  options: { excludeId?: string | null; kind?: 'project' | 'template' } = {},
): string {
  const normalized = normalizeProjectName(baseName)
  if (!findDuplicateProjectName(projects, normalized, options)) return normalized

  for (let n = 2; n < 1000; n++) {
    const candidate = `${normalized} (${n})`
    if (!findDuplicateProjectName(projects, candidate, options)) return candidate
  }

  return `${normalized} ${Date.now()}`
}

export function isSameProjectNameAs(a: string, b: string): boolean {
  return projectNamesMatch(a, b)
}
