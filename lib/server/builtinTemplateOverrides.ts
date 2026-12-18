import { get, put } from '@vercel/blob'
import { writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ApiError } from '@/lib/server/api-error'
import type { TemplateDefinition, CatalogTemplateMeta } from '@/types/template'
import type { VisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { catalogMetaWithSettings } from '@/lib/server/catalog'
import { execute, queryOne } from '@/lib/server/database'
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
 * - `blob`: Vercel Blob. Used whenever BLOB_READ_WRITE_TOKEN is set (Production and Preview),
 *   so a save is live straight away and survives deploys without committing the JSON.
 * - `local`: the database override table plus content/templates/<id>.json, for local dev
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

export async function readBuiltinTemplateOverride(id: string): Promise<TemplateDefinition | null> {
  const row = await queryOne<{ data: string }>(
    `SELECT data FROM builtin_template_overrides WHERE id = $1`,
    [id],
  )

  if (!row) return null
  return validateTemplateDefinition(JSON.parse(row.data))
}

/** The saved edit of a built-in template, or null when it still matches its bundled JSON. */
export async function loadBuiltinTemplateOverride(id: string): Promise<TemplateDefinition | null> {
  const token = blobToken()
  if (token) return readBuiltinTemplateBlob(id, token)
  // Production keeps these edits in Blob only; the table is for local dev.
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

  await execute(
    `INSERT INTO builtin_template_overrides (id, data, updated_at)
     VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    [definition.id, data, new Date().toISOString()],
  )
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
