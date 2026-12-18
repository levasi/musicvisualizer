import type { MusicVisualizerProject } from '@/types/project'
import type { ProjectKind } from '@/types/template'
import { PROJECT_FILE_VERSION } from '@/types/project'
import { ApiError } from './api-error'
import { queryRows } from './database'
import { findDuplicateProjectName, normalizeProjectName, projectNameSlug } from '@/features/project/projectName'
import { isOwnProjectAssetUrl } from './projectAssetBlobs'

const MAX_PROJECT_BYTES = 100 * 1024 * 1024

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
  for (const [id, asset] of Object.entries(project.assets ?? {})) {
    assertStoredFile(asset, `asset ${id}`)
  }
  if (project.audio) assertStoredFile(project.audio, 'audio')
  return project
}

/** Each file is inline bytes or one of our uploaded Blob files — never an arbitrary URL. */
function assertStoredFile(file: { dataBase64?: unknown; url?: unknown }, label: string): void {
  if (typeof file?.dataBase64 === 'string') return
  if (file?.url !== undefined && isOwnProjectAssetUrl(file.url)) return
  throw new ApiError(400, `Invalid project file: ${label} has no stored data`)
}

export function serializeProject(project: MusicVisualizerProject): string {
  const data = JSON.stringify(project)
  if (data.length > MAX_PROJECT_BYTES) {
    throw new ApiError(413, 'Project is too large to save (max 100 MB). Try a shorter audio track.')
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

export async function assertUniqueProjectName(
  userId: string,
  name: string,
  kind: ProjectKind,
  excludeId?: string | null,
): Promise<void> {
  const rows = await queryRows<{ id: string; name: string; kind: ProjectKind }>(
    `SELECT id, name, kind FROM projects WHERE user_id = $1 AND kind = $2`,
    [userId, kind],
  )
  const clash = findDuplicateProjectName(rows, name, { excludeId, kind })

  if (clash) {
    const label = kind === 'template' ? 'template' : 'project'
    throw new ApiError(
      409,
      `A ${label} named “${normalizeProjectName(clash.name)}” already exists. Choose a different name.`,
    )
  }
}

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
