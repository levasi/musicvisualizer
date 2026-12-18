import { createHash } from 'node:crypto'
import type { MusicVisualizerProject } from '@/types/project'
import { ApiError } from '@/lib/server/api-error'
import { execute, queryOne, queryRows } from '@/lib/server/database'
import { getFileStore } from './fileStore'
import { convertImage, isRasterImage } from './imageConversion'
import {
  filePathname,
  fileUrl,
  parseFileUrl,
  previewPathname,
  stagingPathname,
  USER_FILES_PREFIX,
  userStagingPrefix,
} from '@/features/project/fileUrls'

export interface StoredFile {
  pathname: string
  owner_id: string
  source_hash: string
  mime: string
  size: number
  has_preview: boolean
}

/** What a client needs to point a project at a stored file. */
export interface StoredFileInfo {
  url: string
  mime: string
}

const FILE_COLUMNS = 'pathname, owner_id, source_hash, mime, size, has_preview'
const SWEEP_EVERY_MS = 60 * 60 * 1000
/** An unused file is kept this long after it was last saved or looked up. */
const UNUSED_GRACE_MS = 24 * 60 * 60 * 1000

function toInfo(file: Pick<StoredFile, 'pathname' | 'mime'>): StoredFileInfo {
  return { url: fileUrl(file.pathname), mime: file.mime }
}

function nowIso(): string {
  return new Date().toISOString()
}

/**
 * The user's stored files for these source hashes, by hash. Marks them used, so the cleanup
 * can't delete a file between this lookup and the save that references it.
 */
export async function findUserFiles(
  userId: string,
  hashes: string[],
): Promise<Record<string, StoredFileInfo>> {
  if (hashes.length === 0) return {}
  const rows = await queryRows<StoredFile>(
    `UPDATE files SET used_at = $3 WHERE owner_id = $1 AND source_hash = ANY($2::text[])
     RETURNING ${FILE_COLUMNS}`,
    [userId, hashes, nowIso()],
  )
  return Object.fromEntries(rows.map((row) => [row.source_hash, toInfo(row)]))
}

async function insertFile(file: StoredFile): Promise<StoredFile> {
  // Two tabs committing the same file: the first row wins and both get it.
  const row = await queryOne<StoredFile>(
    `INSERT INTO files (pathname, owner_id, source_hash, mime, size, has_preview, used_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (owner_id, source_hash) DO UPDATE SET used_at = excluded.used_at
     RETURNING ${FILE_COLUMNS}`,
    [file.pathname, file.owner_id, file.source_hash, file.mime, file.size, file.has_preview, nowIso()],
  )
  return row!
}

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex')
}

/** Convert an image to WebP (plus a card preview) and store it as the user's file. */
async function storeImage(userId: string, hash: string, original: Buffer, mime: string): Promise<StoredFileInfo> {
  const store = getFileStore()
  const { webp, preview } = await convertImage(original, mime)
  const pathname = filePathname(userId, `${hash}.webp`)
  await store.write(pathname, webp, 'image/webp')
  if (preview) await store.write(previewPathname(pathname), preview, 'image/webp')
  return toInfo(
    await insertFile({
      pathname,
      owner_id: userId,
      source_hash: hash,
      mime: 'image/webp',
      size: webp.length,
      has_preview: preview !== null,
    }),
  )
}

/**
 * Store bytes the server already has (moving old projects' inline files), the same way an
 * upload is committed: deduplicated by hash, images converted to WebP.
 */
export async function storeFileBytes(
  userId: string,
  bytes: Buffer,
  mime: string,
  ext: string,
): Promise<StoredFileInfo> {
  const hash = sha256(bytes)
  const existing = await findUserFiles(userId, [hash])
  if (existing[hash]) return existing[hash]
  const type = mime.trim().toLowerCase() || 'application/octet-stream'
  if (isRasterImage(type)) return storeImage(userId, hash, bytes, type)
  const pathname = filePathname(userId, `${hash}.${ext}`)
  await getFileStore().write(pathname, bytes, type)
  return toInfo(
    await insertFile({ pathname, owner_id: userId, source_hash: hash, mime: type, size: bytes.length, has_preview: false }),
  )
}

/**
 * Turn an upload the browser just finished (in the user's staging folder) into a stored file.
 * Raster images are converted to WebP here, once: every later save of the same image reuses the
 * result. Video, audio and SVG are moved as they are.
 */
export async function commitUpload(
  userId: string,
  input: { hash: string; ext: string; mime: string; size: number },
): Promise<StoredFileInfo> {
  const store = getFileStore()
  const staging = stagingPathname(userId, input.hash, input.ext)
  const existing = await findUserFiles(userId, [input.hash])
  if (existing[input.hash]) {
    await store.remove([staging])
    return existing[input.hash]
  }

  const mime = input.mime.trim().toLowerCase()
  if (isRasterImage(mime)) {
    const original = await store.readBuffer(staging)
    if (!original) throw new ApiError(404, 'The upload was not found. Try saving again.')
    if (sha256(original) !== input.hash) {
      await store.remove([staging])
      throw new ApiError(400, 'The uploaded file does not match its checksum. Try saving again.')
    }
    const stored = await storeImage(userId, input.hash, original, mime)
    await store.remove([staging])
    return stored
  }

  if (!/^(video|audio)\//.test(mime) && mime !== 'image/svg+xml') {
    throw new ApiError(400, 'Only images, video and audio can be added to a project.')
  }
  const pathname = filePathname(userId, `${input.hash}.${input.ext}`)
  try {
    await store.move(staging, pathname, mime)
  } catch {
    throw new ApiError(404, 'The upload was not found. Try saving again.')
  }
  return toInfo(
    await insertFile({
      pathname,
      owner_id: userId,
      source_hash: input.hash,
      mime,
      size: input.size,
      has_preview: false,
    }),
  )
}

/** Of these files, the ones a published template or a built-in template uses. */
export async function publicFiles(pathnames: string[]): Promise<Set<string>> {
  if (pathnames.length === 0) return new Set()
  const rows = await queryRows<{ pathname: string }>(
    `SELECT DISTINCT r.pathname
     FROM file_refs r LEFT JOIN projects p ON p.id = r.project_id
     WHERE r.pathname = ANY($1::text[])
       AND (r.builtin_id IS NOT NULL OR (p.kind = 'template' AND p.published = 1))`,
    [pathnames],
  )
  return new Set(rows.map((row) => row.pathname))
}

/** Owners see their own files; everyone sees files of published and built-in templates. */
export async function canReadFile(pathname: string, userId: string | null): Promise<boolean> {
  if (userId && pathname.startsWith(`${USER_FILES_PREFIX}${userId}/`)) return true
  return (await publicFiles([pathname])).has(pathname)
}

/** A copy of another user's public file (e.g. from a template) in the user's own folder. */
async function adoptFile(userId: string, file: StoredFile): Promise<StoredFile> {
  const own = await queryOne<StoredFile>(
    `UPDATE files SET used_at = $3 WHERE owner_id = $1 AND source_hash = $2 RETURNING ${FILE_COLUMNS}`,
    [userId, file.source_hash, nowIso()],
  )
  if (own) return own
  const store = getFileStore()
  const name = file.pathname.split('/').pop()!
  const pathname = filePathname(userId, name)
  await store.copy(file.pathname, pathname, file.mime)
  if (file.has_preview) {
    await store.copy(previewPathname(file.pathname), previewPathname(pathname), 'image/webp')
  }
  return insertFile({ ...file, pathname, owner_id: userId })
}

/**
 * Check a project's files before saving it, and return the pathnames it uses.
 * Every file must already be stored (the browser uploads them first); files from someone else's
 * published template are copied into the user's own folder, so the project keeps working if that
 * template is later removed.
 */
export async function prepareProjectFiles(
  userId: string,
  project: MusicVisualizerProject,
): Promise<{ project: MusicVisualizerProject; pathnames: string[] }> {
  const refs: Array<{ label: string; url?: unknown; dataBase64?: unknown }> = [
    ...Object.entries(project.assets ?? {}).map(([id, asset]) => ({ label: id, ...asset })),
    ...(project.audio ? [{ label: 'audio', ...project.audio }] : []),
  ]
  const wanted = new Map<string, string>()
  for (const ref of refs) {
    if (ref.dataBase64 !== undefined) {
      throw new ApiError(400, 'Project files must be uploaded before saving. Reload and try again.')
    }
    const parsed = parseFileUrl(ref.url)
    if (!parsed) throw new ApiError(400, `Invalid project file: ${ref.label}`)
    wanted.set(ref.url as string, parsed.pathname)
  }
  if (wanted.size === 0) return { project, pathnames: [] }

  const rows = await queryRows<StoredFile>(
    `SELECT ${FILE_COLUMNS} FROM files WHERE pathname = ANY($1::text[])`,
    [[...new Set(wanted.values())]],
  )
  const byPathname = new Map(rows.map((row) => [row.pathname, row]))
  const foreign = rows.filter((row) => row.owner_id !== userId)
  const readable = await publicFiles(foreign.map((row) => row.pathname))

  const resolved = new Map<string, StoredFile>()
  for (const pathname of new Set(wanted.values())) {
    const file = byPathname.get(pathname)
    if (!file) {
      throw new ApiError(400, 'A file in this project is missing. Add it again and save.')
    }
    if (file.owner_id === userId) {
      resolved.set(pathname, file)
    } else if (readable.has(pathname)) {
      resolved.set(pathname, await adoptFile(userId, file))
    } else {
      throw new ApiError(403, 'This project uses a file you do not have access to.')
    }
  }

  const urlFor = (url: string) => {
    const file = resolved.get(wanted.get(url)!)!
    return { url: fileUrl(file.pathname), mime: file.mime }
  }
  const assets = Object.fromEntries(
    Object.entries(project.assets ?? {}).map(([id, asset]) => [
      id,
      { name: asset.name, ...urlFor(asset.url!) },
    ]),
  )
  const audio = project.audio ? { name: project.audio.name, ...urlFor(project.audio.url!) } : null
  return {
    project: { ...project, assets, audio },
    pathnames: [...new Set([...resolved.values()].map((file) => file.pathname))],
  }
}

/**
 * Wrap a statement that saves one project or built-in template edit (and returns its `id`) so
 * the same statement also records which files it uses: atomic, and one round trip.
 * `pathnamesParam` is the `$n` holding the pathnames array.
 */
export function withFileRefs(
  saveStatement: string,
  owner: 'project_id' | 'builtin_id',
  pathnamesParam: string,
): string {
  const paths = `${pathnamesParam}::text[]`
  return `WITH saved AS (${saveStatement}),
    cleared AS (
      DELETE FROM file_refs
      WHERE ${owner} IN (SELECT id FROM saved) AND pathname <> ALL(${paths})
    ),
    added AS (
      INSERT INTO file_refs (pathname, ${owner})
      SELECT path, saved.id FROM saved, unnest(${paths}) AS path
      ON CONFLICT DO NOTHING
    )
    SELECT * FROM saved`
}

/**
 * Delete the user's files that nothing uses any more (a day after they were last used), and
 * uploads that were never committed. Runs at most hourly per user, after a save or delete.
 */
export async function sweepUserFiles(userId: string): Promise<number> {
  const now = Date.now()
  const claimed = await execute(
    `UPDATE users SET files_swept_at = $2
     WHERE id = $1 AND (files_swept_at IS NULL OR files_swept_at < $3)`,
    [userId, new Date(now).toISOString(), new Date(now - SWEEP_EVERY_MS).toISOString()],
  )
  if (claimed === 0) return 0

  const cutoff = new Date(now - UNUSED_GRACE_MS)
  const unused = await queryRows<{ pathname: string; has_preview: boolean }>(
    `DELETE FROM files f
     WHERE owner_id = $1 AND used_at < $2
       AND NOT EXISTS (SELECT 1 FROM file_refs r WHERE r.pathname = f.pathname)
     RETURNING pathname, has_preview`,
    [userId, cutoff.toISOString()],
  )
  const store = getFileStore()
  const staging = (await store.list(userStagingPrefix(userId)))
    .filter((entry) => entry.uploadedAt < cutoff)
    .map((entry) => entry.pathname)
  const pathnames = [
    ...unused.flatMap((file) =>
      file.has_preview ? [file.pathname, previewPathname(file.pathname)] : [file.pathname],
    ),
    ...staging,
  ]
  await store.remove(pathnames)
  return pathnames.length
}
