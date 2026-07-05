import type { MusicVisualizerProject } from '~/types/project'
import type {
  CatalogTemplateMeta,
  PublishTemplateCatalog,
  TemplateBadge,
  TemplateCategory,
  TemplateDefinition,
} from '~/types/template'
import type { VisualizerPreset, VisualizerSettings } from '~/types/visualizer'

export function catalogMetaToPublishCatalog(meta: CatalogTemplateMeta): PublishTemplateCatalog {
  return {
    description: meta.description,
    category: meta.category,
    tags: meta.tags,
    gradientClass: meta.previewClass,
    ...(meta.badge ? { badge: meta.badge } : {}),
    ...(meta.author ? { author: meta.author } : {}),
  }
}

export function studioTemplateToPublishCatalog(template: {
  description: string
  category: TemplateCategory
  tags: string[]
  previewClass: string
  badge?: TemplateBadge
  author?: string
}): PublishTemplateCatalog {
  return {
    description: template.description,
    category: template.category,
    tags: template.tags,
    gradientClass: template.previewClass,
    ...(template.badge ? { badge: template.badge } : {}),
    ...(template.author ? { author: template.author } : {}),
  }
}

export async function listCatalogTemplates(): Promise<
  Array<CatalogTemplateMeta & { settings: VisualizerSettings; preset: VisualizerPreset }>
> {
  const res = await fetch('/api/catalog/templates', { cache: 'no-store' })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not load catalog')
  const { templates } = await res.json()
  return templates
}

export async function loadCatalogTemplate(id: string): Promise<{
  template: CatalogTemplateMeta
  project: MusicVisualizerProject
}> {
  const res = await fetch(`/api/catalog/templates/${id}`, { cache: 'no-store' })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not load template')
  return res.json()
}

export async function deleteCatalogTemplate(id: string): Promise<void> {
  const res = await fetch(`/api/templates/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Delete failed')
}

export async function fetchBuiltinCatalog(): Promise<{
  hidden: string[]
  templates: Array<CatalogTemplateMeta & { settings: VisualizerSettings; preset: VisualizerPreset }>
}> {
  const res = await fetch('/api/catalog/builtin', { cache: 'no-store' })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not load built-in templates')
  const { hidden, templates } = await res.json()
  return {
    hidden: Array.isArray(hidden) ? hidden.filter((id): id is string => typeof id === 'string') : [],
    templates: Array.isArray(templates) ? templates : [],
  }
}

export async function listHiddenBuiltinTemplateIds(): Promise<string[]> {
  const { hidden } = await fetchBuiltinCatalog()
  return hidden
}

export async function hideBuiltinTemplate(id: string): Promise<void> {
  const res = await fetch(`/api/catalog/builtin/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Delete failed')
}

export async function updateCatalogTemplate(
  id: string,
  project: MusicVisualizerProject,
  catalog: PublishTemplateCatalog,
): Promise<{ template: CatalogTemplateMeta; project: MusicVisualizerProject }> {
  const res = await fetch(`/api/templates/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ project, publish: true, catalog }),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not update template')
  return res.json()
}

export async function updateBuiltinTemplate(
  id: string,
  definition: TemplateDefinition,
): Promise<void> {
  const res = await fetch(`/api/catalog/builtin/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(definition),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not update template')
}

export async function loadBuiltinTemplateForEdit(id: string): Promise<{
  definition: TemplateDefinition
  project: MusicVisualizerProject
}> {
  const res = await fetch(`/api/catalog/builtin/${id}`, { cache: 'no-store' })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not load template')
  const { definition } = await res.json()
  return { definition, project: definition.project }
}
