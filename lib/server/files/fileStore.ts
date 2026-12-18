import { BlobError, copy, del, get, list, put, rename } from '@vercel/blob'
import { createReadStream } from 'node:fs'
import { mkdir, readFile, readdir, rename as renameFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative, sep } from 'node:path'
import { Readable } from 'node:stream'
import { parseRange } from '@/lib/server/httpRange'

/**
 * Where project files are kept:
 * - Production and Preview (FILES_READ_WRITE_TOKEN): the private Vercel Blob store. Nothing in it
 *   is reachable without the token; the app serves files through /api/files after checking who
 *   may see them.
 * - Local dev: data/files on disk (FILES_DIR overrides it, e.g. for tests), so localhost never
 *   touches production storage and works the same way.
 */
export interface FileRead {
  body: ReadableStream<Uint8Array>
  /** 200, or 206 for a byte range. */
  status: 200 | 206
  headers: Record<string, string>
}

export interface FileStore {
  readonly kind: 'blob' | 'local'
  /** The file, or a byte range of it for media; null when it doesn't exist. 416 → 'unsatisfiable'. */
  read(pathname: string, range: string | null): Promise<FileRead | 'unsatisfiable' | null>
  readBuffer(pathname: string): Promise<Buffer | null>
  write(pathname: string, body: Buffer, contentType: string): Promise<void>
  move(from: string, to: string, contentType: string): Promise<void>
  copy(from: string, to: string, contentType: string): Promise<void>
  remove(pathnames: string[]): Promise<void>
  /** Pathnames under a prefix with when they were written. */
  list(prefix: string): Promise<Array<{ pathname: string; uploadedAt: Date }>>
}

export function filesToken(): string | null {
  return process.env.FILES_READ_WRITE_TOKEN || null
}

function createBlobStore(token: string): FileStore {
  const options = { access: 'private' as const, token }
  const writeOptions = (contentType: string) => ({
    ...options,
    contentType,
    addRandomSuffix: false,
    // Paths are content hashes in the owner's own folder: an overwrite writes the same bytes.
    allowOverwrite: true,
  })
  return {
    kind: 'blob',
    async read(pathname, range) {
      let result
      try {
        result = await get(pathname, { ...options, headers: range ? { range } : undefined })
      } catch (err) {
        if (err instanceof BlobError && err.message.includes('416')) return 'unsatisfiable'
        throw err
      }
      if (!result || result.statusCode !== 200) return null
      const headers: Record<string, string> = { 'Content-Type': result.blob.contentType }
      for (const name of ['content-length', 'content-range', 'etag']) {
        const value = result.headers.get(name)
        if (value) headers[name] = value
      }
      return { body: result.stream, status: headers['content-range'] ? 206 : 200, headers }
    },
    async readBuffer(pathname) {
      const result = await get(pathname, options)
      if (!result || result.statusCode !== 200) return null
      return Buffer.from(await new Response(result.stream).arrayBuffer())
    },
    async write(pathname, body, contentType) {
      await put(pathname, body, writeOptions(contentType))
    },
    async move(from, to, contentType) {
      await rename(from, to, writeOptions(contentType))
    },
    async copy(from, to, contentType) {
      await copy(from, to, writeOptions(contentType))
    },
    async remove(pathnames) {
      if (pathnames.length > 0) await del(pathnames, { token })
    },
    async list(prefix) {
      const found: Array<{ pathname: string; uploadedAt: Date }> = []
      let cursor: string | undefined
      do {
        const page = await list({ prefix, cursor, token })
        for (const blob of page.blobs) found.push({ pathname: blob.pathname, uploadedAt: blob.uploadedAt })
        cursor = page.hasMore ? page.cursor : undefined
      } while (cursor)
      return found
    },
  }
}

const LOCAL_TYPES: Record<string, string> = {
  webp: 'image/webp',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
  ogv: 'video/ogg',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
}

function createLocalStore(root: string): FileStore {
  const fullPath = (pathname: string) => {
    const path = join(root, pathname)
    if (!path.startsWith(root + sep)) throw new Error(`Invalid file path: ${pathname}`)
    return path
  }
  const writeLocal = async (pathname: string, body: Buffer) => {
    const path = fullPath(pathname)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, body)
  }
  const exists = async (path: string) => (await stat(path).catch(() => null))?.isFile() ?? false
  return {
    kind: 'local',
    async read(pathname, rangeHeader) {
      const path = fullPath(pathname)
      const info = await stat(path).catch(() => null)
      if (!info?.isFile()) return null
      const ext = pathname.split('.').pop() ?? ''
      const headers: Record<string, string> = {
        'Content-Type': LOCAL_TYPES[ext] ?? 'application/octet-stream',
      }
      const range = parseRange(rangeHeader, info.size)
      if (range === 'unsatisfiable') return 'unsatisfiable'
      const { start, end } = range ?? { start: 0, end: info.size - 1 }
      headers['content-length'] = String(end - start + 1)
      if (range) headers['content-range'] = `bytes ${start}-${end}/${info.size}`
      const stream = Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream<Uint8Array>
      return { body: stream, status: range ? 206 : 200, headers }
    },
    async readBuffer(pathname) {
      const path = fullPath(pathname)
      return (await exists(path)) ? readFile(path) : null
    },
    async write(pathname, body) {
      await writeLocal(pathname, body)
    },
    async move(from, to) {
      const target = fullPath(to)
      await mkdir(dirname(target), { recursive: true })
      await renameFile(fullPath(from), target)
    },
    async copy(from, to) {
      await writeLocal(to, await readFile(fullPath(from)))
    },
    async remove(pathnames) {
      await Promise.all(pathnames.map((pathname) => rm(fullPath(pathname), { force: true })))
    },
    async list(prefix) {
      const dir = fullPath(prefix.replace(/\/$/, ''))
      const names = await readdir(dir, { recursive: true }).catch(() => [] as string[])
      const found = await Promise.all(
        names.map(async (name) => {
          const path = join(dir, name)
          const info = await stat(path)
          if (!info.isFile()) return null
          return { pathname: relative(root, path).split(sep).join('/'), uploadedAt: info.mtime }
        }),
      )
      return found.filter((entry) => entry !== null)
    },
  }
}

export function localFilesDir(): string {
  return process.env.FILES_DIR || join(process.cwd(), 'data', 'files')
}

export function getFileStore(): FileStore {
  const token = filesToken()
  if (token) return createBlobStore(token)
  if (process.env.VERCEL === '1') {
    throw new Error('Project file storage is not configured: set FILES_READ_WRITE_TOKEN.')
  }
  return createLocalStore(localFilesDir())
}
