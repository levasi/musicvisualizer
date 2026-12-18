import type { MusicVisualizerProject } from '@/types/project'
import type { ProjectKind } from '@/types/template'
import { PROJECT_FILE_VERSION } from '@/types/project'
import { ApiError } from './api-error'
import { queryOne, queryRows } from './database'
import { isUniqueViolation } from './migrations'
import { normalizeProjectName, projectNameSlug } from '@/features/project/projectName'

/** Files are stored separately, so a project is settings only; stay well under the 4.5 MB body limit. */
const MAX_PROJECT_BYTES = 4 * 1024 * 1024

export interface ProjectRow {
  id: string
  user_id: string
  name: string
  saved_at: string
  data: string
  kind: ProjectKind
  source_template_id: string | null
}

/** The columns the project/template lists read (never the large `data`). */
export interface ProjectListRow {
  id: string
  name: string
  saved_at: string
  kind: string
  source_template_id: string | null
}

export interface ProjectMeta {
  id: string
  name: string
  savedAt: string
  kind: ProjectKind
  sourceTemplateId: string | null
}

export function parseProjectPayload(raw: unknown): MusicVisualizerProject {
  if (!raw || typeof raw !== 'object') {
    throw new ApiError(400, 'Invalid project payload')
  }
  const project = raw as MusicVisualizerProject
  if (project.version !== PROJECT_FILE_VERSION) {
    throw new ApiError(400, `Unsupported project version: ${project.version}`)
  }
  if (!project.settings || !project.preset || typeof project.name !== 'string') {
    throw new ApiError(400, 'Invalid project file')
  }
  // Files are checked (and must be stored) in prepareProjectFiles.
  return project
}

export function serializeProject(project: MusicVisualizerProject): string {
  const data = JSON.stringify(project)
  if (data.length > MAX_PROJECT_BYTES) {
    throw new ApiError(413, 'Project is too large to save.')
  }
  return data
}

export function rowToMeta(row: {
  id: string
  name: string
  saved_at: string
  kind?: string | null
  source_template_id?: string | null
}): ProjectMeta {
  const kind = row.kind === 'template' ? 'template' : 'project'
  return {
    id: row.id,
    name: row.name,
    savedAt: row.saved_at,
    kind,
    sourceTemplateId: row.source_template_id ?? null,
  }
}

export function parseSaveOptions(body: unknown): {
  kind: ProjectKind
  sourceTemplateId: string | null
} {
  if (!body || typeof body !== 'object') {
    return { kind: 'project', sourceTemplateId: null }
  }
  const raw = body as { kind?: unknown; sourceTemplateId?: unknown }
  const kind = raw.kind === 'template' ? 'template' : 'project'
  const sourceTemplateId =
    typeof raw.sourceTemplateId === 'string' && raw.sourceTemplateId.trim()
      ? raw.sourceTemplateId.trim()
      : null
  return { kind, sourceTemplateId }
}

/**
 * Run a save, turning a clash on the unique (user, kind, name slug) index into a 409 naming the
 * existing project. The database is the only check, so two saves at once can't both take a name.
 * `kind` may be a function: a rename only looks it up if there is a clash.
 */
export async function withUniqueProjectName<T>(
  target: { userId: string; kind: ProjectKind | (() => Promise<ProjectKind>); name: string },
  save: () => Promise<T>,
): Promise<T> {
  try {
    return await save()
  } catch (err) {
    if (!isUniqueViolation(err) || (err as { constraint?: string }).constraint !== PROJECT_NAME_INDEX) {
      throw err
    }
    const kind = typeof target.kind === 'function' ? await target.kind() : target.kind
    const clash = await queryOne<{ name: string }>(
      `SELECT name FROM projects
       WHERE user_id = $1 AND kind = $2 AND split_part(name_slug, '~', 1) = $3
       ORDER BY saved_at DESC LIMIT 1`,
      [target.userId, kind, projectNameSlug(target.name)],
    )
    const label = kind === 'template' ? 'template' : 'project'
    throw new ApiError(
      409,
      `A ${label} named “${normalizeProjectName(clash?.name ?? target.name)}” already exists. Choose a different name.`,
    )
  }
}

/**
 * SQL for the `name_slug` column on update, with `$n` the new slug: a row keeps its stored value
 * while its slug is unchanged (so legacy `<slug>~<id>` duplicates still save), else takes the new.
 */
export function nameSlugUpdate(param: string): string {
  return `CASE WHEN split_part(name_slug, '~', 1) = ${param} THEN name_slug ELSE ${param} END`
}

/** The unique index behind project names (see migrations). */
const PROJECT_NAME_INDEX = 'projects_user_kind_slug_idx'

export const PROJECT_LIST_COLUMNS = 'id, name, saved_at, kind, source_template_id'

export function deserializeProject(data: string): MusicVisualizerProject {
  try {
    return parseProjectPayload(JSON.parse(data))
  } catch (err) {
    if (err instanceof ApiError) throw err
    throw new ApiError(500, 'Corrupt project data')
  }
}

const FULL_ID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Earlier links looked like /editor/<name>-<first 8 chars of the id>. */
const LEGACY_SHORT_ID_PATTERN = /(?:^|-)([0-9a-f]{8})$/i

/**
 * Full id of the user's project for the path segment after /editor, or null.
 * Matches the name slug first (preferring `kind`, then the most recently saved: only legacy data
 * can share a slug, and the editor links those by id), then the
 * older id-based links: a full id, or a name followed by the id's first 8 characters.
 */
export async function resolveProjectIdForUser(
  userId: string,
  segment: string,
  kind: ProjectKind = 'project',
): Promise<string | null> {
  const rows = await queryRows<{ id: string; name: string; kind: ProjectKind | null }>(
    `SELECT id, name, kind FROM projects WHERE user_id = $1 ORDER BY saved_at DESC`,
    [userId],
  )

  // Normalize the segment the same way names are, so /editor/Café finds "cafe".
  const slug = projectNameSlug(segment)
  const bySlug = rows.filter((row) => projectNameSlug(row.name) === slug)
  const byName = bySlug.find((row) => (row.kind ?? 'project') === kind) ?? bySlug[0]
  if (byName) return byName.id

  const full = FULL_ID_PATTERN.exec(segment)?.[0].toLowerCase()
  if (full) return rows.find((row) => row.id === full)?.id ?? null
  const short = LEGACY_SHORT_ID_PATTERN.exec(segment)?.[1].toLowerCase()
  if (!short) return null
  const byShortId = rows.filter((row) => row.id.startsWith(short))
  return byShortId.length === 1 ? byShortId[0].id : null
}
