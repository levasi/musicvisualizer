import type { MusicVisualizerProject } from '~/types/project'
import type { VisualizerPreset, VisualizerSettings } from '~/types/visualizer'
import type { CatalogTemplateMeta, TemplateBadge, TemplateCategory } from '~/types/template'
import { validateTemplateDefinition } from '~/utils/validateTemplate'

import whiteSnow from '@/content/templates/white-snow.json'

export type { TemplateBadge, TemplateCategory } from '~/types/template'

export interface StudioTemplate {
  id: string
  name: string
  description: string
  preset: VisualizerPreset
  /** Tailwind classes for the template card preview swatch */
  previewClass: string
  category: TemplateCategory
  tags: string[]
  badge?: TemplateBadge
  author?: string
  /** Built-in catalog entry */
  source: 'builtin'
  createProject: () => MusicVisualizerProject
}

export interface UserStudioTemplate {
  id: string
  name: string
  description: string
  preset: VisualizerPreset
  previewClass: string
  category: TemplateCategory
  tags: string[]
  author?: string
  source: 'user'
  projectId: string
  sourceTemplateId: string | null
  createProject: () => MusicVisualizerProject
}

export interface CatalogStudioTemplate {
  id: string
  name: string
  description: string
  preset: VisualizerPreset
  previewClass: string
  category: TemplateCategory
  tags: string[]
  badge?: TemplateBadge
  author?: string
  source: 'catalog'
  catalogId: string
  settings: VisualizerSettings
  savedAt: string
}

export interface BuiltinStudioTemplate {
  id: string
  name: string
  description: string
  preset: VisualizerPreset
  previewClass: string
  category: TemplateCategory
  tags: string[]
  badge?: TemplateBadge
  author?: string
  source: 'builtin'
  settings: VisualizerSettings
  savedAt: string
}

export type GalleryTemplate = BuiltinStudioTemplate | UserStudioTemplate | CatalogStudioTemplate

export const TEMPLATE_CATEGORIES: { id: TemplateCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'neon', label: 'Neon' },
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'particles', label: 'Particles' },
  { id: '3d', label: '3D' },
  { id: 'nature', label: 'Nature' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'retro', label: 'Retro' },
]

export const DEFAULT_TEMPLATE_ID = 'white-snow'

/** Homepage Start Creating / Get Started — forks White Snow instead of a blank canvas. */
export const DEFAULT_EDITOR_HREF = `/editor?template=${DEFAULT_TEMPLATE_ID}`

const BUILTIN_RAW = [whiteSnow] as const

function definitionToStudioTemplate(
  definition: ReturnType<typeof validateTemplateDefinition>,
): StudioTemplate {
  const project = structuredClone(definition.project)
  return {
    id: definition.id,
    name: definition.name,
    description: definition.description,
    preset: definition.project.preset,
    previewClass:
      definition.preview.gradientClass ??
      'bg-gradient-to-br from-zinc-800 via-zinc-900 to-black',
    category: definition.category,
    tags: definition.tags,
    ...(definition.badge ? { badge: definition.badge } : {}),
    author: definition.author,
    source: 'builtin',
    createProject: () => structuredClone(project),
  }
}

export const STUDIO_TEMPLATES: StudioTemplate[] = BUILTIN_RAW.map((raw) =>
  definitionToStudioTemplate(validateTemplateDefinition(raw)),
)

const templateById = new Map(STUDIO_TEMPLATES.map((template) => [template.id, template]))

export function getStudioTemplate(id: string | null | undefined): StudioTemplate {
  if (id && templateById.has(id)) {
    return templateById.get(id)!
  }
  return templateById.get(DEFAULT_TEMPLATE_ID)!
}

export function createProjectFromTemplate(id: string | null | undefined): MusicVisualizerProject {
  return getStudioTemplate(id).createProject()
}

export function isValidTemplateId(id: string): boolean {
  return templateById.has(id)
}

/** Template used when the editor opens with no project, catalog, or last-saved file. */
export function resolveDefaultEditorTemplateId(templateId?: string | null): string {
  if (templateId && isValidTemplateId(templateId)) return templateId
  return DEFAULT_TEMPLATE_ID
}

const USER_TEMPLATE_PREVIEW =
  'bg-gradient-to-br from-violet-900/80 via-indigo-950 to-[#050508]'

export function accountMetaToGalleryTemplate(meta: {
  id: string
  name: string
  sourceTemplateId?: string | null
}): UserStudioTemplate {
  const sourceName = meta.sourceTemplateId
    ? getStudioTemplate(meta.sourceTemplateId).name
    : null

  return {
    id: `user-${meta.id}`,
    name: meta.name,
    description: sourceName ? `Based on ${sourceName}` : 'Your saved template',
    preset: meta.sourceTemplateId
      ? getStudioTemplate(meta.sourceTemplateId).preset
      : getStudioTemplate(DEFAULT_TEMPLATE_ID).preset,
    previewClass: USER_TEMPLATE_PREVIEW,
    category: 'minimal',
    tags: ['My template'],
    author: 'You',
    source: 'user',
    projectId: meta.id,
    sourceTemplateId: meta.sourceTemplateId ?? null,
    createProject: () => {
      throw new Error('Load user templates from the editor or account API')
    },
  }
}

/** @deprecated Use accountMetaToGalleryTemplate for gallery listings. */
export function accountTemplateToGalleryTemplate(
  meta: { id: string; name: string; savedAt: string; sourceTemplateId: string | null },
  project: MusicVisualizerProject,
): UserStudioTemplate {
  return {
    ...accountMetaToGalleryTemplate(meta),
    preset: project.preset,
    createProject: () => structuredClone(project),
  }
}

export function catalogMetaToGalleryTemplate(
  entry: CatalogTemplateMeta & { settings: VisualizerSettings; preset: VisualizerPreset },
): CatalogStudioTemplate {
  return {
    id: `catalog-${entry.id}`,
    catalogId: entry.id,
    name: entry.name,
    description: entry.description,
    preset: entry.preset,
    previewClass: entry.previewClass,
    category: entry.category,
    tags: entry.tags,
    settings: entry.settings,
    savedAt: entry.savedAt,
    source: 'catalog',
    ...(entry.badge ? { badge: entry.badge } : {}),
    ...(entry.author ? { author: entry.author } : {}),
  }
}

export function builtinMetaToGalleryTemplate(
  entry: CatalogTemplateMeta & { settings: VisualizerSettings; preset: VisualizerPreset },
): BuiltinStudioTemplate {
  return {
    id: entry.id,
    name: entry.name,
    description: entry.description,
    preset: entry.preset,
    previewClass: entry.previewClass,
    category: entry.category,
    tags: entry.tags,
    settings: entry.settings,
    savedAt: entry.savedAt,
    source: 'builtin',
    ...(entry.badge ? { badge: entry.badge } : {}),
    ...(entry.author ? { author: entry.author } : {}),
  }
}

export function getTemplateEditorHref(template: GalleryTemplate, options?: { edit?: boolean }): string {
  const edit = options?.edit ? '&editTemplate=1' : ''
  if (template.source === 'catalog') {
    return `/editor?catalog=${template.catalogId}${edit}`
  }
  if (template.source === 'user') {
    return `/editor?project=${template.projectId}${edit}`
  }
  return `/editor?template=${template.id}${edit}`
}
