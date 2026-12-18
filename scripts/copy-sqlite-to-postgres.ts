/**
 * One-off: copy everything from the old SQLite file (data/app.sqlite) into Postgres.
 * The target is the app's database: PGlite in data/pglite, or Neon when DATABASE_URL is set.
 * Rows that already exist (same id) are left alone, so it is safe to re-run. SQLite is not changed.
 *
 * With BLOB_READ_WRITE_TOKEN set (copying into production), each project's inline files are moved
 * to its owner's Blob folder and JPEG/PNG become WebP, as a live save would: Vercel can't send a
 * response over 4.5 MB, so inline projects would not load. Built-in template edits are skipped
 * there, because production keeps those in Blob, not the database.
 *
 * Stop the dev server first: PGlite allows one process at a time.
 *
 * Run: npx tsx scripts/copy-sqlite-to-postgres.ts
 */
import Database from 'better-sqlite3'
import { put } from '@vercel/blob'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { getDatabase } from '../lib/server/database'
import { optimizeProjectImages } from '../lib/server/optimizeImages'
import { userAssetPrefix } from '../lib/server/projectAssetBlobs'
import { assetExtension } from '../features/project/projectAssets'
import type { MusicVisualizerProject, ProjectAsset, ProjectAudio } from '../types/project'

const blobToken = process.env.BLOB_READ_WRITE_TOKEN || null

async function uploadFile<T extends ProjectAsset | ProjectAudio>(
  file: T,
  userId: string,
  ext: string,
): Promise<T> {
  if (!blobToken || file.dataBase64 === undefined) return file
  const bytes = Buffer.from(file.dataBase64, 'base64')
  const hash = createHash('sha256').update(bytes).digest('hex')
  const stored = await put(`${userAssetPrefix(userId)}${hash}.${ext}`, bytes, {
    access: 'public',
    token: blobToken,
    contentType: file.mime || 'application/octet-stream',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60 * 60 * 24 * 365,
  })
  const moved = { ...file, url: stored.url }
  delete moved.dataBase64
  return moved
}

/** Move a project's inline files to Blob and convert its images, like a live save. */
async function moveProjectFiles(data: string, userId: string): Promise<string> {
  const project = JSON.parse(data) as MusicVisualizerProject
  const assets: Record<string, ProjectAsset> = {}
  for (const [id, asset] of Object.entries(project.assets ?? {})) {
    assets[id] = await uploadFile(asset, userId, assetExtension(asset))
  }
  const audio = project.audio
    ? await uploadFile(project.audio, userId, project.audio.name.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() ?? 'mp3')
    : null
  return JSON.stringify(await optimizeProjectImages({ ...project, assets, audio }))
}

const SQLITE_PATH = join(process.cwd(), 'data', 'app.sqlite')

/** Parents before children, so foreign keys hold. */
const TABLES = [
  'users',
  'projects',
  'object3d_templates',
  'shader_presets',
  'builtin_template_overrides',
  'hidden_builtin_templates',
] as const

async function main() {
  if (!existsSync(SQLITE_PATH)) {
    console.log(`No SQLite database at ${SQLITE_PATH}; nothing to copy.`)
    return
  }
  const sqlite = new Database(SQLITE_PATH, { readonly: true })
  const db = await getDatabase()
  console.log(process.env.DATABASE_URL ? 'Copying into Neon (DATABASE_URL).' : 'Copying into local PGlite.')

  for (const table of TABLES) {
    if (blobToken && table === 'builtin_template_overrides') {
      console.log(`${table}: skipped (production keeps built-in template edits in Blob)`)
      continue
    }
    const exists = sqlite
      .prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`)
      .get(table)
    if (!exists) continue

    const targetColumns = new Set(
      (
        await db.query<{ column_name: string }>(
          `SELECT column_name FROM information_schema.columns WHERE table_name = $1`,
          [table],
        )
      ).rows.map((row) => row.column_name),
    )

    let copied = 0
    let skipped = 0
    for (const row of sqlite.prepare(`SELECT * FROM ${table}`).iterate() as Iterable<
      Record<string, unknown>
    >) {
      if (table === 'projects' && blobToken) {
        row.data = await moveProjectFiles(String(row.data), String(row.user_id))
      }
      const columns = Object.keys(row).filter((column) => targetColumns.has(column))
      const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ')
      const result = await db.query(
        `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
        columns.map((column) => row[column]),
      )
      if (result.rowCount > 0) copied += 1
      else skipped += 1
    }
    console.log(`${table}: copied ${copied}, already there ${skipped}`)
  }
  sqlite.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
