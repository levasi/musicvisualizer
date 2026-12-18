/**
 * One-off: copy everything from the old SQLite file (data/app.sqlite) into Postgres, then move
 * every inline project file to file storage (images become WebP), as a live save would.
 *
 * Targets the app's database and file storage: PGlite in data/pglite and data/files locally, or
 * Neon and the private Blob store when DATABASE_URL and FILES_READ_WRITE_TOKEN are set.
 * Rows that already exist (same id) are left alone, so it is safe to re-run. SQLite is not changed.
 *
 * Stop the dev server first: PGlite allows one process at a time.
 *
 * Run: npx tsx scripts/copy-sqlite-to-postgres.ts
 */
import Database from 'better-sqlite3'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { getDatabase } from '../lib/server/database'
import { backfillProjectNameSlugs } from '../lib/server/migrations'
import { migrateLegacyFiles } from '../lib/server/files/migrateLegacyFiles'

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
  const db = await getDatabase()
  console.log(process.env.DATABASE_URL ? 'Target: Neon (DATABASE_URL).' : 'Target: local PGlite.')

  if (existsSync(SQLITE_PATH)) {
    const sqlite = new Database(SQLITE_PATH, { readonly: true })
    for (const table of TABLES) {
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
    // Copied projects have no name slug yet.
    await backfillProjectNameSlugs(db)
  } else {
    console.log(`No SQLite database at ${SQLITE_PATH}; only moving files.`)
  }

  await migrateLegacyFiles()
}

main()
  // An open PGlite database keeps Node running: exit once done.
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
