import type { MusicVisualizerProject, ProjectAsset, ProjectAudio } from '@/types/project'
import type { TemplateDefinition } from '@/types/template'
import { execute, queryOne, queryRows } from '@/lib/server/database'
import { isAppAdmin } from '@/lib/server/admin'
import { assetExtension } from '@/features/project/projectAssets'
import { parseFileUrl } from '@/features/project/fileUrls'
import { definitionToTemplateJson } from '@/features/templates/validateTemplate'
import { storeFileBytes, withFileRefs } from './files'

/** Files from before /api/files: in the old public Blob store (`project-assets/…`). */
function isLegacyBlobUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.hostname.endsWith('.public.blob.vercel-storage.com') && parsed.pathname.startsWith('/project-assets/')
  } catch {
    return false
  }
}

function audioExtension(audio: ProjectAudio): string {
  return audio.name.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() ?? 'mp3'
}

async function legacyBytes(file: ProjectAsset | ProjectAudio): Promise<Buffer | null> {
  if (file.dataBase64 !== undefined) return Buffer.from(file.dataBase64, 'base64')
  if (file.url && isLegacyBlobUrl(file.url)) {
    const res = await fetch(file.url)
    if (!res.ok) throw new Error(`Could not download ${file.url}: ${res.status}`)
    return Buffer.from(await res.arrayBuffer())
  }
  return null
}

/** The project with every inline or old-Blob file stored as the owner's file; null if none. */
async function migrateProject(
  ownerId: string,
  project: MusicVisualizerProject,
): Promise<{ project: MusicVisualizerProject; pathnames: string[] } | null> {
  let changed = false
  const pathnames = new Set<string>()
  const move = async <T extends ProjectAsset | ProjectAudio>(file: T, ext: string): Promise<T> => {
    const bytes = await legacyBytes(file)
    if (!bytes) {
      const current = parseFileUrl(file.url)
      if (current) pathnames.add(current.pathname)
      return file
    }
    changed = true
    const stored = await storeFileBytes(ownerId, bytes, file.mime, ext)
    pathnames.add(parseFileUrl(stored.url)!.pathname)
    const name = stored.mime === 'image/webp' ? file.name.replace(/\.[^.]+$/, '') + '.webp' : file.name
    return { name, mime: stored.mime, url: stored.url } as T
  }
  const assets: Record<string, ProjectAsset> = {}
  for (const [id, asset] of Object.entries(project.assets ?? {})) {
    assets[id] = await move(asset, assetExtension(asset))
  }
  const audio = project.audio ? await move(project.audio, audioExtension(project.audio)) : null
  return changed ? { project: { ...project, assets, audio }, pathnames: [...pathnames] } : null
}

/**
 * Move every saved project, template and built-in template edit that still has inline files (or
 * files in the old public Blob store) to stored files, converting images to WebP once. Safe to
 * re-run: projects already on stored files are skipped.
 */
export async function migrateLegacyFiles(log: (line: string) => void = console.log): Promise<void> {
  const projects = await queryRows<{ id: string; user_id: string; name: string; data: string }>(
    `SELECT id, user_id, name, data FROM projects`,
  )
  let moved = 0
  for (const row of projects) {
    const result = await migrateProject(row.user_id, JSON.parse(row.data) as MusicVisualizerProject)
    if (!result) continue
    await execute(
      withFileRefs(`UPDATE projects SET data = $2 WHERE id = $1 RETURNING id`, 'project_id', '$3'),
      [row.id, JSON.stringify(result.project), result.pathnames],
    )
    moved += 1
    log(`${row.name}: ${Math.round(row.data.length / 1024)} KB → ${Math.round(JSON.stringify(result.project).length / 1024)} KB`)
  }

  const overrides = await queryRows<{ id: string; data: string }>(
    `SELECT id, data FROM builtin_template_overrides`,
  )
  if (overrides.length > 0) {
    // Built-in template edits have no owner: their files go to an admin's folder.
    const users = await queryRows<{ id: string; email: string }>(
      `SELECT id, email FROM users ORDER BY created_at`,
    )
    const owner = users.find((user) => isAppAdmin(user.email)) ?? users[0]
    for (const row of overrides) {
      const definition = JSON.parse(row.data) as TemplateDefinition
      if (!owner) {
        log(`Built-in template ${row.id}: skipped, no user to own its files`)
        continue
      }
      const result = await migrateProject(owner.id, definition.project)
      if (!result) continue
      await execute(
        withFileRefs(
          `UPDATE builtin_template_overrides SET data = $2 WHERE id = $1 RETURNING id`,
          'builtin_id',
          '$3',
        ),
        [row.id, definitionToTemplateJson({ ...definition, project: result.project }), result.pathnames],
      )
      moved += 1
      log(`Built-in template ${row.id}: moved its files`)
    }
  }
  const files = await queryOne<{ count: string }>(`SELECT count(*) AS count FROM files`)
  log(`Moved files of ${moved} project(s) and template(s); ${files?.count ?? 0} stored file(s) in all.`)
}
