import type { MusicVisualizerProject } from '@/types/project'
import type {
  CatalogTemplateMeta,
  PublishTemplateCatalog,
  TemplateBadge,
  TemplateCategory,
} from '@/types/template'
import type { VisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { ApiError } from '@/lib/server/api-error'
import { deserializeProject, type ProjectRow } from '@/lib/server/projects'
import { inlineSettingsAssets } from '@/features/project/projectAssets'

const DEFAULT_CATALOG_GRADIENT =
  'bg-gradient-to-br from-violet-900/80 via-indigo-950 to-[#050508]'

export interface CatalogTemplateRow extends ProjectRow {
  published: number
  catalog_description: string | null
  catalog_category: string | null
  catalog_tags: string | null
  catalog_badge: string | null
  catalog_author: string | null
  catalog_gradient: string | null
}

export function parseCatalogPayload(raw: unknown): PublishTemplateCatalog {
  if (!raw || typeof raw !== 'object') {
    throw new ApiError(400, 'Invalid catalog payload')
  }
  const body = raw as PublishTemplateCatalog
  const category = body.category
  const validCategories: TemplateCategory[] = [
    'neon',
    'lyrics',
    'particles',
    '3d',
    'nature',
    'minimal',
    'retro',
  ]
  if (!validCategories.includes(category)) {
    throw new ApiError(400, 'Invalid template category')
  }

  return {
    description: typeof body.description === 'string' ? body.description.trim() : '',
    category,
    tags: Array.isArray(body.tags)
      ? body.tags.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
      : [],
    gradientClass:
      typeof body.gradientClass === 'string' && body.gradientClass.trim()
        ? body.gradientClass.trim()
        : DEFAULT_CATALOG_GRADIENT,
    badge:
      body.badge === 'popular' || body.badge === 'new' || body.badge === 'hot'
        ? body.badge
        : undefined,
    author: typeof body.author === 'string' ? body.author.trim() : undefined,
  }
}

function parseTagsJson(raw: string | null): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter((tag): tag is string => typeof tag === 'string')
      : []
  } catch {
    return []
  }
}

export function rowToCatalogMeta(row: CatalogTemplateRow): CatalogTemplateMeta {
  const project = deserializeProject(row.data)
  const category = (row.catalog_category ?? 'minimal') as TemplateCategory
  const badge = row.catalog_badge as TemplateBadge | null

  return {
    id: row.id,
    name: row.name,
    description: row.catalog_description?.trim() || 'Custom template',
    category,
    tags: parseTagsJson(row.catalog_tags),
    previewClass: row.catalog_gradient?.trim() || DEFAULT_CATALOG_GRADIENT,
    preset: project.preset,
    savedAt: row.saved_at,
    ...(badge === 'popular' || badge === 'new' || badge === 'hot' ? { badge } : {}),
    ...(row.catalog_author?.trim() ? { author: row.catalog_author.trim() } : {}),
  }
}

export function catalogMetaWithSettings(
  meta: CatalogTemplateMeta,
  project: MusicVisualizerProject,
): CatalogTemplateMeta & { settings: VisualizerSettings; preset: VisualizerPreset } {
  return {
    ...meta,
    preset: project.preset,
    settings: inlineSettingsAssets(project.settings, project.assets ?? {}),
  }
}

export const CATALOG_TEMPLATE_SELECT = `
  id, user_id, name, saved_at, data, kind, source_template_id,
  published, catalog_description, catalog_category, catalog_tags,
  catalog_badge, catalog_author, catalog_gradient
`
