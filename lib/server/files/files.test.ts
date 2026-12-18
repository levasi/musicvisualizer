import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, stat, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MusicVisualizerProject } from '@/types/project'
import { createTestDatabase, execute, queryOne, queryRows, setDatabaseForTests } from '@/lib/server/database'
import { getFileStore } from './fileStore'
import {
  canReadFile,
  commitUpload,
  prepareProjectFiles,
  storeFileBytes,
  sweepUserFiles,
  withFileRefs,
} from './files'
import { stagingPathname } from '@/features/project/fileUrls'

let dir: string

const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

async function photo(size: number): Promise<Buffer> {
  // A gradient with grain: compresses like a photo, unlike a flat test image.
  const pixels = Buffer.alloc(size * size * 3)
  for (let i = 0; i < size * size; i++) {
    const x = i % size
    const y = Math.floor(i / size)
    pixels[i * 3] = (x * 255) / size + ((i * 7919) % 17)
    pixels[i * 3 + 1] = (y * 255) / size
    pixels[i * 3 + 2] = ((x + y) * 127) / size + ((i * 104729) % 13)
  }
  return sharp(pixels, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer()
}

async function stage(userId: string, bytes: Buffer, ext: string): Promise<string> {
  const hash = sha256(bytes)
  await getFileStore().write(stagingPathname(userId, hash, ext), bytes, '')
  return hash
}

function project(files: Record<string, { url?: string; dataBase64?: string }>): MusicVisualizerProject {
  return {
    version: 1,
    name: 'P',
    savedAt: '2026-12-19T00:00:00.000Z',
    preset: 'bars',
    settings: {},
    assets: Object.fromEntries(
      Object.entries(files).map(([id, file]) => [id, { name: `${id}.png`, mime: 'image/png', ...file }]),
    ),
    audio: null,
  } as unknown as MusicVisualizerProject
}

async function saveProject(id: string, userId: string, pathnames: string[], published = 0) {
  await queryOne(
    withFileRefs(
      `INSERT INTO projects (id, user_id, name, name_slug, saved_at, data, kind, published)
       VALUES ($1, $2, $1, $1, '2026-12-19', '{}', 'template', $4)
       ON CONFLICT (id) DO UPDATE SET published = excluded.published
       RETURNING id`,
      'project_id',
      '$3',
    ),
    [id, userId, pathnames, published],
  )
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mv-files-'))
  vi.stubEnv('FILES_DIR', dir)
  vi.stubEnv('FILES_READ_WRITE_TOKEN', '')
  const db = await createTestDatabase()
  setDatabaseForTests(db)
  await db.query(
    `INSERT INTO users (id, email, created_at) VALUES
       ('alice', 'alice@example.com', '2026-01-01'), ('bob', 'bob@example.com', '2026-01-01')`,
  )
})

afterEach(async () => {
  vi.unstubAllEnvs()
  setDatabaseForTests(null)
  await rm(dir, { recursive: true, force: true })
})

describe('commitUpload', () => {
  it('stores an image as WebP once, with a card preview, and reuses it after', async () => {
    const png = await photo(1200)
    const hash = await stage('alice', png, 'png')

    const stored = await commitUpload('alice', { hash, ext: 'png', mime: 'image/png', size: png.length })
    expect(stored).toEqual({ url: `/api/files/alice/${hash}.webp`, mime: 'image/webp' })
    const webp = await readFile(join(dir, 'files', 'alice', `${hash}.webp`))
    expect((await sharp(webp).metadata()).format).toBe('webp')
    const preview = await sharp(await readFile(join(dir, 'files', 'alice', `${hash}.preview.webp`))).metadata()
    expect(Math.max(preview.width!, preview.height!)).toBe(960)
    await expect(stat(join(dir, 'staging', 'alice', `${hash}.png`))).rejects.toThrow()

    // Same file again (another tab, or after a reload): no second conversion or row.
    await stage('alice', png, 'png')
    expect(await commitUpload('alice', { hash, ext: 'png', mime: 'image/png', size: png.length })).toEqual(stored)
    expect(await queryRows('SELECT 1 FROM files')).toHaveLength(1)
  })

  it('rejects an upload whose bytes do not match the checksum', async () => {
    const png = await photo(64)
    const wrong = 'a'.repeat(64)
    await getFileStore().write(stagingPathname('alice', wrong, 'png'), png, '')
    await expect(
      commitUpload('alice', { hash: wrong, ext: 'png', mime: 'image/png', size: png.length }),
    ).rejects.toMatchObject({ statusCode: 400 })
  })

  it('moves video and audio as they are', async () => {
    const video = Buffer.from('not really a video')
    const hash = await stage('alice', video, 'mp4')
    const stored = await commitUpload('alice', { hash, ext: 'mp4', mime: 'video/mp4', size: video.length })
    expect(stored).toEqual({ url: `/api/files/alice/${hash}.mp4`, mime: 'video/mp4' })
    expect(await readFile(join(dir, 'files', 'alice', `${hash}.mp4`))).toEqual(video)
  })

  it('refuses other file types', async () => {
    const hash = await stage('alice', Buffer.from('<html>'), 'html')
    await expect(
      commitUpload('alice', { hash, ext: 'html', mime: 'text/html', size: 6 }),
    ).rejects.toMatchObject({ statusCode: 400 })
  })
})

describe('prepareProjectFiles', () => {
  it('refuses inline files, foreign URLs and files that are not stored', async () => {
    await expect(prepareProjectFiles('alice', project({ a: { dataBase64: 'AAAA' } }))).rejects.toMatchObject({ statusCode: 400 })
    await expect(
      prepareProjectFiles('alice', project({ a: { url: 'https://evil.example/x.png' } })),
    ).rejects.toMatchObject({ statusCode: 400 })
    await expect(
      prepareProjectFiles('alice', project({ a: { url: `/api/files/alice/${'b'.repeat(64)}.webp` } })),
    ).rejects.toMatchObject({ statusCode: 400 })
  })

  it('accepts the user’s own files and returns their pathnames', async () => {
    const stored = await storeFileBytes('alice', await photo(64), 'image/png', 'png')
    const result = await prepareProjectFiles('alice', project({ a: { url: stored.url }, b: { url: stored.url } }))
    expect(result.pathnames).toEqual([`files/${stored.url.slice('/api/files/'.length)}`])
    expect(result.project.assets.a).toEqual({ name: 'a.png', url: stored.url, mime: 'image/webp' })
  })

  it('refuses another user’s private file', async () => {
    const bobs = await storeFileBytes('bob', await photo(64), 'image/png', 'png')
    await expect(prepareProjectFiles('alice', project({ a: { url: bobs.url } }))).rejects.toMatchObject({ statusCode: 403 })
  })

  it('copies a published template’s file into the user’s own folder', async () => {
    const png = await photo(1200)
    const bobs = await storeFileBytes('bob', png, 'image/png', 'png')
    const bobsPath = `files/${bobs.url.slice('/api/files/'.length)}`
    await saveProject('tpl', 'bob', [bobsPath], 1)

    const result = await prepareProjectFiles('alice', project({ a: { url: bobs.url } }))
    const own = `/api/files/alice/${sha256(png)}.webp`
    expect(result.project.assets.a.url).toBe(own)
    expect(await readFile(join(dir, 'files', 'alice', `${sha256(png)}.webp`))).toEqual(
      await readFile(join(dir, 'files', 'bob', `${sha256(png)}.webp`)),
    )
    await stat(join(dir, 'files', 'alice', `${sha256(png)}.preview.webp`))
  })
})

describe('who can read a file', () => {
  it('is the owner, or anyone once a published template uses it', async () => {
    const stored = await storeFileBytes('bob', await photo(64), 'image/png', 'png')
    const pathname = `files/${stored.url.slice('/api/files/'.length)}`
    expect(await canReadFile(pathname, 'bob')).toBe(true)
    expect(await canReadFile(pathname, 'alice')).toBe(false)
    expect(await canReadFile(pathname, null)).toBe(false)

    await saveProject('tpl', 'bob', [pathname], 0)
    expect(await canReadFile(pathname, 'alice')).toBe(false)
    await saveProject('tpl', 'bob', [pathname], 1)
    expect(await canReadFile(pathname, null)).toBe(true)
  })
})

describe('withFileRefs', () => {
  it('keeps a project’s file references in step with each save', async () => {
    const a = await storeFileBytes('alice', Buffer.from('a'), 'audio/mpeg', 'mp3')
    const b = await storeFileBytes('alice', Buffer.from('b'), 'audio/mpeg', 'mp3')
    const path = (url: string) => `files/${url.slice('/api/files/'.length)}`
    const refs = async () =>
      (await queryRows<{ pathname: string }>(`SELECT pathname FROM file_refs ORDER BY pathname`)).map((r) => r.pathname)

    await saveProject('p1', 'alice', [path(a.url), path(b.url)])
    expect(await refs()).toEqual([path(a.url), path(b.url)].sort())
    await saveProject('p1', 'alice', [path(b.url)])
    expect(await refs()).toEqual([path(b.url)])
    await execute(`DELETE FROM projects WHERE id = 'p1'`)
    expect(await refs()).toEqual([])
  })
})

describe('sweepUserFiles', () => {
  it('deletes files no project uses a day after their last use, and stale uploads', async () => {
    const used = await storeFileBytes('alice', Buffer.from('used'), 'audio/mpeg', 'mp3')
    const unused = await storeFileBytes('alice', Buffer.from('unused'), 'audio/mpeg', 'mp3')
    const recent = await storeFileBytes('alice', Buffer.from('recent'), 'audio/mpeg', 'mp3')
    const path = (url: string) => `files/${url.slice('/api/files/'.length)}`
    await saveProject('p1', 'alice', [path(used.url)])
    await execute(`UPDATE files SET used_at = '2026-01-01' WHERE pathname <> $1`, [path(recent.url)])
    const staleUpload = stagingPathname('alice', 'c'.repeat(64), 'png')
    await getFileStore().write(staleUpload, Buffer.from('x'), '')
    await utimes(join(dir, staleUpload), new Date('2026-01-01'), new Date('2026-01-01'))

    expect(await sweepUserFiles('alice')).toBe(2)
    const left = (await queryRows<{ pathname: string }>(`SELECT pathname FROM files`)).map((r) => r.pathname).sort()
    expect(left).toEqual([path(used.url), path(recent.url)].sort())
    await expect(stat(join(dir, path(unused.url)))).rejects.toThrow()
    await expect(stat(join(dir, staleUpload))).rejects.toThrow()

    // At most hourly.
    expect(await sweepUserFiles('alice')).toBe(0)
  })
})

describe('storeFileBytes', () => {
  it('dedupes by content per user', async () => {
    const bytes = Buffer.from(randomUUID())
    const first = await storeFileBytes('alice', bytes, 'video/mp4', 'mp4')
    expect(await storeFileBytes('alice', bytes, 'video/mp4', 'mp4')).toEqual(first)
    expect((await storeFileBytes('bob', bytes, 'video/mp4', 'mp4')).url).toContain('/bob/')
  })
})
