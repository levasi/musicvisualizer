import type { StoredProjectMeta } from '@/features/project/projectStore'

export const FALLBACK_PROJECT_NAME = 'Untitled project'

export function normalizeProjectName(name: string): string {
  const trimmed = name.trim()
  return trimmed || FALLBACK_PROJECT_NAME
}

/** True when the user never named the project: it is blank or still has the placeholder name. */
export function isUnnamedProject(name: string): boolean {
  return normalizeProjectName(name).toLowerCase() === FALLBACK_PROJECT_NAME.toLowerCase()
}

/**
 * URL form of a project name ("Winter Cassette mine" → "winter-cassette-mine"). Letters in any
 * script, digits and emoji are kept; everything else collapses to single hyphens. Accents are
 * dropped from Latin letters only ("Café" → "cafe"): in scripts such as Devanagari or Thai the
 * combining marks are vowels, and dropping them would merge different words.
 */
export function projectNameSlug(name: string): string {
  const slug = normalizeProjectName(name)
    .normalize('NFKD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Extended_Pictographic}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'untitled'
}

/** Two names clash when they would share a URL: "Stars", " stars " and "Stars!" are one project. */
export function projectNamesMatch(a: string, b: string): boolean {
  return projectNameSlug(a) === projectNameSlug(b)
}

function sameText(a: string, b: string): boolean {
  return normalizeProjectName(a).toLowerCase() === normalizeProjectName(b).toLowerCase()
}

/**
 * Entry whose name would clash with `name` (same kind, excluding `excludeId`). Names must be
 * unique by URL slug, since the editor URL is /editor/<slug>. Projects saved before that rule may
 * already share a slug: while a project keeps its slug only identical names count, so those
 * projects can still be saved.
 */
export function findDuplicateProjectName<T extends Pick<StoredProjectMeta, 'id' | 'name' | 'kind'>>(
  projects: T[],
  name: string,
  options: { excludeId?: string | null; kind?: 'project' | 'template' } = {},
): T | undefined {
  const kind = options.kind ?? 'project'
  const self = options.excludeId ? projects.find((entry) => entry.id === options.excludeId) : undefined
  const keepsSlug = self !== undefined && projectNamesMatch(self.name, name)
  return projects.find(
    (entry) =>
      entry.id !== options.excludeId &&
      (entry.kind ?? 'project') === kind &&
      (keepsSlug ? sameText(entry.name, name) : projectNamesMatch(entry.name, name)),
  )
}

/** True when another project of the same kind shares this name's URL (legacy data only). */
export function projectSlugIsShared(
  projects: Pick<StoredProjectMeta, 'id' | 'name' | 'kind'>[],
  id: string,
  name: string,
  kind: 'project' | 'template' = 'project',
): boolean {
  return projects.some(
    (entry) => entry.id !== id && (entry.kind ?? 'project') === kind && projectNamesMatch(entry.name, name),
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
