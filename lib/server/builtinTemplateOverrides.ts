import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { TemplateDefinition, CatalogTemplateMeta } from '@/types/template'
import type { VisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { catalogMetaWithSettings } from '@/lib/server/catalog'
import { execute, queryOne, queryRows } from '@/lib/server/database'
import { STUDIO_TEMPLATES } from '@/features/templates/templates'
import { PROJECT_ASSET_PREFIX, mapSettingsUrls } from '@/features/project/projectAssets'
import { filePreviewUrl, parseFileUrl } from '@/features/project/fileUrls'
import { prepareProjectFiles, withFileRefs } from '@/lib/server/files/files'
import { getFileStore } from '@/lib/server/files/fileStore'
import { definitionToTemplateJson, validateTemplateDefinition } from '@/features/templates/validateTemplate'

function builtinTemplatePath(id: string): string {
  return path.join(process.cwd(), 'content', 'templates', `${id}.json`)
}

export async function readBuiltinTemplateFile(id: string): Promise<TemplateDefinition> {
  const raw = await readFile(builtinTemplatePath(id), 'utf8')
  return validateTemplateDefinition(JSON.parse(raw))
}

/**
 * Local dev: also write content/templates/<id>.json, so the edit can be committed and ship in
 * the bundle. Its stored files are copied to public/images/templates/, since the JSON must not
 * point at this machine's file store.
 */
export async function writeBuiltinTemplateFile(definition: TemplateDefinition): Promise<void> {
  const store = getFileStore()
  if (store.kind !== 'local') return
  const exported: Record<string, string> = {}
  for (const asset of Object.values(definition.project.assets ?? {})) {
    const parsed = parseFileUrl(asset.url)
    if (!parsed || exported[asset.url!]) continue
    const body = await store.readBuffer(parsed.pathname)
    if (!body) continue
    const name = `${definition.id}-${parsed.name.slice(0, 12)}.${parsed.name.split('.').pop()}`
    await mkdir(path.join(process.cwd(), 'public', 'images', 'templates'), { recursive: true })
    await writeFile(path.join(process.cwd(), 'public', 'images', 'templates', name), body)
    exported[asset.url!] = `/images/templates/${name}`
  }
  const assets = definition.project.assets ?? {}
  const settings = mapSettingsUrls(definition.project.settings, (url) => {
    if (!url?.startsWith(PROJECT_ASSET_PREFIX)) return url
    const asset = assets[url.slice(PROJECT_ASSET_PREFIX.length)]
    return (asset?.url && exported[asset.url]) || url
  })
  const keptAssets = Object.fromEntries(
    Object.entries(assets).filter(([, asset]) => !asset.url || !exported[asset.url]),
  )
  const data = definitionToTemplateJson({
    ...definition,
    project: { ...definition.project, settings, assets: keptAssets },
  })
  await writeFile(builtinTemplatePath(definition.id), data, 'utf8')
}

/**
 * Saved built-in template edits live in the database (shared by every server instance), with
 * the files they use recorded so anyone can load them. `local` means content/templates/<id>.json
 * was written too (local dev): commit it to ship the edit in the bundle.
 */
export type BuiltinTemplateStorage = 'database' | 'local'

export async function readBuiltinTemplateOverride(id: string): Promise<TemplateDefinition | null> {
  const row = await queryOne<{ data: string }>(
    `SELECT data FROM builtin_template_overrides WHERE id = $1`,
    [id],
  )

  if (!row) return null
  return validateTemplateDefinition(JSON.parse(row.data))
}

/** The saved edit of a built-in template, or null when it still matches its bundled JSON. */
export const loadBuiltinTemplateOverride = readBuiltinTemplateOverride

export async function loadBuiltinTemplateDefinition(id: string): Promise<TemplateDefinition> {
  return (await loadBuiltinTemplateOverride(id)) ?? readBuiltinTemplateFile(id)
}

export async function saveBuiltinTemplateOverride(
  userId: string,
  input: TemplateDefinition,
): Promise<{ storage: BuiltinTemplateStorage; definition: TemplateDefinition }> {
  const { project, pathnames } = await prepareProjectFiles(userId, input.project)
  const definition = { ...input, project }
  await execute(
    withFileRefs(
      `INSERT INTO builtin_template_overrides (id, data, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
       RETURNING id`,
      'builtin_id',
      '$4',
    ),
    [definition.id, definitionToTemplateJson(definition), new Date().toISOString(), pathnames],
  )
  if (getFileStore().kind === 'local') {
    await writeBuiltinTemplateFile(definition)
    return { storage: 'local', definition }
  }
  return { storage: 'database', definition }
}

function toPreviewImageUrl(url: string | null): string | null {
  if (!url) return url
  if (url.startsWith('/images/') && url.endsWith('.webp')) return url.replace(/\.webp$/, '.preview.webp')
  return filePreviewUrl(url)
}

export async function listBuiltinTemplatesForGallery(): Promise<
  Array<CatalogTemplateMeta & { settings: VisualizerSettings; preset: VisualizerPreset }>
> {
  // One query for every saved edit, instead of one per template.
  const rows = await queryRows<{ id: string; data: string }>(
    `SELECT id, data FROM builtin_template_overrides`,
  )
  const overrides = new Map(rows.map((row) => [row.id, row.data]))
  const entries = await Promise.all(
    STUDIO_TEMPLATES.map(async (template) => {
      const saved = overrides.get(template.id)
      const definition = saved
        ? validateTemplateDefinition(JSON.parse(saved))
        : await readBuiltinTemplateFile(template.id)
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
      const entry = catalogMetaWithSettings(meta, definition.project)
      // Cards are small: use the .preview.webp copies of images.
      return { ...entry, settings: mapSettingsUrls(entry.settings, toPreviewImageUrl) }
    }),
  )
  return entries
}
