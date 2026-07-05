import type { MusicVisualizerProject } from '@/types/project'
import type { ProjectKind } from '@/types/template'
import { PROJECT_FILE_VERSION } from '@/types/project'
import { ApiError } from './api-error'
import { getDatabase } from './database'
import { normalizeProjectName } from '@/utils/projectName'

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
  return project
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

export function assertUniqueProjectName(
  userId: string,
  name: string,
  kind: ProjectKind,
  excludeId?: string | null,
): void {
  const normalized = normalizeProjectName(name).toLowerCase()
  const row = excludeId
    ? (getDatabase()
        .prepare(
          `SELECT id FROM projects
           WHERE user_id = ? AND kind = ? AND LOWER(TRIM(name)) = ? AND id != ?
           LIMIT 1`,
        )
        .get(userId, kind, normalized, excludeId) as { id: string } | undefined)
    : (getDatabase()
        .prepare(
          `SELECT id FROM projects
           WHERE user_id = ? AND kind = ? AND LOWER(TRIM(name)) = ?
           LIMIT 1`,
        )
        .get(userId, kind, normalized) as { id: string } | undefined)

  if (row) {
    const label = kind === 'template' ? 'template' : 'project'
    throw new ApiError(
      409,
      `A ${label} named “${normalizeProjectName(name)}” already exists. Choose a different name.`,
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
