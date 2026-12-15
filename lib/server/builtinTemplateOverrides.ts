import { writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { TemplateDefinition, CatalogTemplateMeta } from '@/types/template'
import type { VisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { catalogMetaWithSettings } from '@/lib/server/catalog'
import { getDatabase } from '@/lib/server/database'
import { STUDIO_TEMPLATES } from '@/features/templates/templates'
import { mapSettingsUrls } from '@/features/project/projectAssets'
import { definitionToTemplateJson, validateTemplateDefinition } from '@/features/templates/validateTemplate'

function builtinTemplatePath(id: string): string {
  return path.join(process.cwd(), 'content', 'templates', `${id}.json`)
}

export async function readBuiltinTemplateFile(id: string): Promise<TemplateDefinition> {
  const raw = await readFile(builtinTemplatePath(id), 'utf8')
  return validateTemplateDefinition(JSON.parse(raw))
}

export function writeBuiltinTemplateFile(definition: TemplateDefinition): void {
  if (process.env.VERCEL === '1') return
  const data = definitionToTemplateJson(definition)
  writeFileSync(builtinTemplatePath(definition.id), data, 'utf8')
}

export function readBuiltinTemplateOverride(id: string): TemplateDefinition | null {
  const row = getDatabase()
    .prepare(`SELECT data FROM builtin_template_overrides WHERE id = ?`)
    .get(id) as { data: string } | undefined

  if (!row) return null
  return validateTemplateDefinition(JSON.parse(row.data))
}

export async function loadBuiltinTemplateDefinition(id: string): Promise<TemplateDefinition> {
  if (process.env.VERCEL !== '1') {
    const override = readBuiltinTemplateOverride(id)
    if (override) return override
  }
  return readBuiltinTemplateFile(id)
}

export function saveBuiltinTemplateOverride(definition: TemplateDefinition): void {
  const data = definitionToTemplateJson(definition)
  getDatabase()
    .prepare(
      `INSERT INTO builtin_template_overrides (id, data, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    )
    .run(definition.id, data, new Date().toISOString())
  writeBuiltinTemplateFile(definition)
}

function toPreviewImageUrl(url: string | null): string | null {
  return url?.startsWith('/images/') && url.endsWith('.webp')
    ? url.replace(/\.webp$/, '.preview.webp')
    : url
}

export async function listBuiltinTemplatesForGallery(): Promise<
  Array<CatalogTemplateMeta & { settings: VisualizerSettings; preset: VisualizerPreset }>
> {
  const entries = await Promise.all(
    STUDIO_TEMPLATES.map(async (template) => {
      const definition = await loadBuiltinTemplateDefinition(template.id)
      const meta: CatalogTemplateMeta = {
        id: definition.id,
        name: definition.name,
        description: definition.description,
        category: definition.category,
        tags: definition.tags,
        previewClass:
          definition.preview.gradientClass?.trim() || template.previewClass,
        preset: definition.project.preset,
        savedAt: definition.project.savedAt,
        ...(definition.badge ? { badge: definition.badge } : {}),
        ...(definition.author ? { author: definition.author } : {}),
      }
      // Cards are small: use the build-time .preview.webp copies of static images.
      const project = {
        ...definition.project,
        settings: mapSettingsUrls(definition.project.settings, toPreviewImageUrl),
      }
      return catalogMetaWithSettings(meta, project)
    }),
  )
  return entries
}
