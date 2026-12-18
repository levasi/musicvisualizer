import type { MusicVisualizerProject } from '~/types/project'
import type {
  CatalogTemplateMeta,
  PublishTemplateCatalog,
  TemplateDefinition,
} from '~/types/template'
import type { VisualizerPreset, VisualizerSettings } from '~/types/visualizer'
import { uploadProjectAssets } from '~/features/project/uploadProjectAssets'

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
    body: JSON.stringify({ project: await uploadProjectAssets(project), publish: true, catalog }),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not update template')
  return res.json()
}

/** Where the server kept the edit: `blob` is live for everyone; `local` wrote the repo JSON. */
export type BuiltinTemplateStorage = 'database' | 'local'

export async function updateBuiltinTemplate(
  id: string,
  definition: TemplateDefinition,
): Promise<BuiltinTemplateStorage> {
  const res = await fetch(`/api/catalog/builtin/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...definition, project: await uploadProjectAssets(definition.project) }),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not update template')
  const { storage } = await res.json()
  return storage === 'local' ? 'local' : 'database'
}

/** Status line after saving a built-in template. */
export function builtinTemplateSavedMessage(
  name: string,
  id: string,
  storage: BuiltinTemplateStorage,
): string {
  return storage === 'database'
    ? `Updated template “${name}”. It is live now.`
    : `Updated template “${name}”. Commit content/templates/${id}.json to deploy.`
}

/** The saved edit of a built-in template, or null when the bundled JSON is current. */
export async function fetchBuiltinTemplateOverride(id: string): Promise<MusicVisualizerProject | null> {
  const res = await fetch(`/api/catalog/builtin/${id}?override=1`, { cache: 'no-store' })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not load template')
  const { definition } = (await res.json()) as { definition: TemplateDefinition | null }
  return definition?.project ?? null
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
