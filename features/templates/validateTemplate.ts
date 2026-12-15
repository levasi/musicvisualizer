import type { MusicVisualizerProject } from '~/types/project'
import { PROJECT_FILE_VERSION } from '~/types/project'
import {
  TEMPLATE_SCHEMA_VERSION,
  type TemplateCategory,
  type TemplateDefinition,
  type TemplatePreview,
} from '~/types/template'
import { normalizeVisualizerSettings } from '~/features/project/projectSettings'

function parseTemplateProject(raw: unknown): MusicVisualizerProject {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Template project must be an object')
  }
  const project = raw as MusicVisualizerProject
  if (project.version !== PROJECT_FILE_VERSION) {
    throw new Error(`Unsupported project version: ${String(project.version)}`)
  }
  if (!project.settings || !project.preset || typeof project.name !== 'string') {
    throw new Error('Invalid template project payload')
  }
  return project
}

const TEMPLATE_CATEGORIES = new Set<TemplateCategory>([
  'neon',
  'lyrics',
  'particles',
  '3d',
  'nature',
  'minimal',
  'retro',
])

function assertString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Template ${field} must be a non-empty string`)
  }
  return value.trim()
}

function parsePreview(raw: unknown): TemplatePreview {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Template preview must be an object')
  }
  const preview = raw as TemplatePreview
  const gradientClass =
    typeof preview.gradientClass === 'string' ? preview.gradientClass.trim() : ''
  const imageUrl = typeof preview.imageUrl === 'string' ? preview.imageUrl.trim() : ''
  if (!gradientClass && !imageUrl) {
    throw new Error('Template preview requires gradientClass or imageUrl')
  }
  return {
    ...(gradientClass ? { gradientClass } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  }
}

function stripAudio(project: MusicVisualizerProject): MusicVisualizerProject {
  return { ...project, audio: null }
}

/** Validate and normalize a built-in template JSON file. */
export function validateTemplateDefinition(raw: unknown): TemplateDefinition {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Template must be an object')
  }

  const data = raw as TemplateDefinition
  if (data.schemaVersion !== TEMPLATE_SCHEMA_VERSION) {
    throw new Error(`Unsupported template schema version: ${String(data.schemaVersion)}`)
  }

  const id = assertString(data.id, 'id')
  const name = assertString(data.name, 'name')
  const description = assertString(data.description, 'description')
  const category = assertString(data.category, 'category') as TemplateCategory
  if (!TEMPLATE_CATEGORIES.has(category)) {
    throw new Error(`Invalid template category: ${category}`)
  }

  if (!Array.isArray(data.tags)) {
    throw new Error('Template tags must be an array')
  }
  const tags = data.tags.map((tag, index) => assertString(tag, `tags[${index}]`))

  const project = parseTemplateProject(data.project)
  if (project.audio !== null) {
    throw new Error(`Template "${id}" must not include audio`)
  }

  const normalizedProject: MusicVisualizerProject = {
    ...stripAudio(project),
    name,
    settings: normalizeVisualizerSettings(project.settings),
  }

  return {
    schemaVersion: TEMPLATE_SCHEMA_VERSION,
    id,
    name,
    description,
    category,
    tags,
    ...(data.badge ? { badge: data.badge } : {}),
    author: data.author?.trim() || 'Wave Studio',
    preview: parsePreview(data.preview),
    project: normalizedProject,
  }
}

/** Decimal places kept in saved template JSON: under a pixel of error even at 4K. */
export const TEMPLATE_JSON_DECIMALS = 4
const TEMPLATE_JSON_SCALE = 10 ** TEMPLATE_JSON_DECIMALS

function roundTemplateNumber(_key: string, value: unknown): unknown {
  if (typeof value !== 'number' || !Number.isFinite(value) || Number.isInteger(value)) return value
  // `+ 0` turns -0 into 0 so tiny negatives don't serialize as "-0".
  return Math.round(value * TEMPLATE_JSON_SCALE) / TEMPLATE_JSON_SCALE + 0
}

/** Serialize a template, rounding decimals so saved files stay short and readable. */
export function definitionToTemplateJson(definition: TemplateDefinition): string {
  return JSON.stringify(definition, roundTemplateNumber, 2)
}
