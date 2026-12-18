import { get, put } from '@vercel/blob'
import { writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ApiError } from '@/lib/server/api-error'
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

/**
 * Where saved built-in template edits live:
 * - `blob`: Vercel Blob. Used whenever BLOB_READ_WRITE_TOKEN is set, which production needs,
 *   because the SQLite file on Vercel sits in per-instance /tmp and would lose the edit.
 * - `local`: the SQLite override table plus content/templates/<id>.json, for local dev
 *   (commit the JSON to ship the change in the bundle).
 */
export type BuiltinTemplateStorage = 'blob' | 'local'

function blobToken(): string | null {
  return process.env.BLOB_READ_WRITE_TOKEN || null
}

function builtinTemplateBlobPath(id: string): string {
  return `builtin-templates/${id}.json`
}

export function builtinTemplateStorage(): BuiltinTemplateStorage {
  return blobToken() ? 'blob' : 'local'
}

async function readBuiltinTemplateBlob(id: string, token: string): Promise<TemplateDefinition | null> {
  // useCache: false reads from origin, so a fresh save is visible straight away.
  const result = await get(builtinTemplateBlobPath(id), { access: 'public', useCache: false, token })
  if (!result || result.statusCode !== 200) return null
  const text = await new Response(result.stream).text()
  return validateTemplateDefinition(JSON.parse(text))
}

export function readBuiltinTemplateOverride(id: string): TemplateDefinition | null {
  const row = getDatabase()
    .prepare(`SELECT data FROM builtin_template_overrides WHERE id = ?`)
    .get(id) as { data: string } | undefined

  if (!row) return null
  return validateTemplateDefinition(JSON.parse(row.data))
}

/** The saved edit of a built-in template, or null when it still matches its bundled JSON. */
export async function loadBuiltinTemplateOverride(id: string): Promise<TemplateDefinition | null> {
  const token = blobToken()
  if (token) return readBuiltinTemplateBlob(id, token)
  // On Vercel without Blob, /tmp SQLite rows are per-instance leftovers: never serve them.
  if (process.env.VERCEL === '1') return null
  return readBuiltinTemplateOverride(id)
}

export async function loadBuiltinTemplateDefinition(id: string): Promise<TemplateDefinition> {
  return (await loadBuiltinTemplateOverride(id)) ?? readBuiltinTemplateFile(id)
}

export async function saveBuiltinTemplateOverride(
  definition: TemplateDefinition,
): Promise<BuiltinTemplateStorage> {
  const data = definitionToTemplateJson(definition)
  const token = blobToken()

  if (token) {
    await put(builtinTemplateBlobPath(definition.id), data, {
      access: 'public',
      token,
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    })
    return 'blob'
  }

  if (process.env.VERCEL === '1') {
    throw new ApiError(
      500,
      'Saving templates needs Vercel Blob in production: set BLOB_READ_WRITE_TOKEN for this project.',
    )
  }

  getDatabase()
    .prepare(
      `INSERT INTO builtin_template_overrides (id, data, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    )
    .run(definition.id, data, new Date().toISOString())
  writeBuiltinTemplateFile(definition)
  return 'local'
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
