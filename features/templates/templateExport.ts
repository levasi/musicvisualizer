import { TEMPLATE_SCHEMA_VERSION, type TemplateCategory, type TemplateDefinition } from '~/types/template'
import type { MusicVisualizerProject } from '~/types/project'
import { definitionToTemplateJson } from '~/features/templates/validateTemplate'
import { downloadBlob, sanitizeFilename } from '~/utils/download'

export interface ExportTemplateCatalogInput {
  id: string
  name: string
  description: string
  category: TemplateCategory
  tags: string[]
  gradientClass: string
  badge?: TemplateDefinition['badge']
  author?: string
}

export function buildTemplateDefinition(
  catalog: ExportTemplateCatalogInput,
  project: MusicVisualizerProject,
): TemplateDefinition {
  return {
    schemaVersion: TEMPLATE_SCHEMA_VERSION,
    id: catalog.id,
    name: catalog.name,
    description: catalog.description,
    category: catalog.category,
    tags: catalog.tags,
    ...(catalog.badge ? { badge: catalog.badge } : {}),
    author: catalog.author ?? 'Wave Studio',
    preview: { gradientClass: catalog.gradientClass },
    project: {
      ...project,
      audio: null,
      name: catalog.name,
      savedAt: new Date().toISOString(),
    },
  }
}

export function downloadTemplateJson(definition: TemplateDefinition) {
  const json = definitionToTemplateJson(definition)
  const blob = new Blob([json], { type: 'application/json' })
  downloadBlob(blob, sanitizeFilename(definition.id, `${definition.id}.template.json`))
}
