import type { MusicVisualizerProject } from '~/types/project'
import type { CatalogTemplateMeta } from '~/types/template'
import type { VisualizerPreset, VisualizerSettings } from '~/types/visualizer'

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
