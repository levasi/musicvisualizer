import { projectNameSlug } from '@/features/project/projectName'
import type { Database } from './database'

/**
 * Versioned schema changes. Each migration runs once per database, in order, and is recorded in
 * `schema_migrations`. Never edit a migration that has shipped: add a new one.
 *
 * - `statements` run in one transaction under an advisory lock, together with the version row, so
 *   two server instances starting at once can't both apply them: the second waits for the lock,
 *   then fails to insert the same version and skips.
 * - `run` is for data changes that need code. It must be idempotent (safe if two instances run
 *   it at once); its version is recorded afterwards.
 */
export interface Migration {
  version: number
  name: string
  statements?: string[]
  run?: (db: Database) => Promise<void>
}

const MIGRATION_LOCK_KEY = 7_340_211

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial schema',
    // IF NOT EXISTS: databases created before versioning already have these.
    statements: [
      `CREATE TABLE IF NOT EXISTS users (
         id TEXT PRIMARY KEY,
         email TEXT NOT NULL,
         password_hash TEXT NOT NULL DEFAULT '',
         google_id TEXT,
         name TEXT,
         picture TEXT,
         theme TEXT,
         created_at TEXT NOT NULL
       )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email))`,
      `CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_idx ON users (google_id) WHERE google_id IS NOT NULL`,
      `CREATE TABLE IF NOT EXISTS projects (
         id TEXT PRIMARY KEY,
         user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
         name TEXT NOT NULL,
         saved_at TEXT NOT NULL,
         data TEXT NOT NULL,
         kind TEXT NOT NULL DEFAULT 'project',
         source_template_id TEXT,
         published INTEGER NOT NULL DEFAULT 0,
         catalog_description TEXT,
         catalog_category TEXT,
         catalog_tags TEXT,
         catalog_badge TEXT,
         catalog_author TEXT,
         catalog_gradient TEXT
       )`,
      `CREATE INDEX IF NOT EXISTS projects_user_kind_list_idx
         ON projects (user_id, kind, saved_at DESC) INCLUDE (id, name, source_template_id)`,
      `CREATE INDEX IF NOT EXISTS projects_published_templates_idx
         ON projects (saved_at DESC) WHERE kind = 'template' AND published = 1`,
      `CREATE TABLE IF NOT EXISTS object3d_templates (
         id TEXT PRIMARY KEY,
         name TEXT NOT NULL,
         data TEXT NOT NULL,
         created_by TEXT,
         created_at TEXT NOT NULL,
         updated_at TEXT NOT NULL
       )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS object3d_templates_name_lower_idx ON object3d_templates (lower(name))`,
      `CREATE TABLE IF NOT EXISTS shader_presets (
         id TEXT PRIMARY KEY,
         name TEXT NOT NULL,
         data TEXT NOT NULL,
         created_by TEXT,
         created_at TEXT NOT NULL,
         updated_at TEXT NOT NULL
       )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS shader_presets_name_lower_idx ON shader_presets (lower(name))`,
      `CREATE TABLE IF NOT EXISTS builtin_template_overrides (
         id TEXT PRIMARY KEY,
         data TEXT NOT NULL,
         updated_at TEXT NOT NULL
       )`,
      `CREATE TABLE IF NOT EXISTS hidden_builtin_templates (
         id TEXT PRIMARY KEY,
         hidden_at TEXT NOT NULL
       )`,
    ],
  },
  {
    version: 2,
    name: 'project name slug column',
    statements: [`ALTER TABLE projects ADD COLUMN IF NOT EXISTS name_slug TEXT`],
  },
  {
    version: 3,
    name: 'backfill project name slugs',
    run: backfillProjectNameSlugs,
  },
  {
    version: 4,
    name: 'unique project names per user and kind',
    statements: [
      `CREATE UNIQUE INDEX IF NOT EXISTS projects_user_kind_slug_idx
         ON projects (user_id, kind, name_slug)`,
    ],
  },
  {
    version: 6,
    name: 'stored files',
    statements: [
      // A draft of this table (never released) may exist in local dev databases as version 5.
      `DROP TABLE IF EXISTS files CASCADE`,
      // One row per stored project file (private Blob store, or data/files locally). `source_hash`
      // is the SHA-256 of the bytes the user added, before WebP conversion, so adding the same
      // file again reuses this row and its converted copy. `used_at` moves on every reuse; a file
      // no project uses is deleted a day after it was last used.
      `CREATE TABLE files (
         pathname TEXT PRIMARY KEY,
         owner_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
         source_hash TEXT NOT NULL,
         mime TEXT NOT NULL,
         size BIGINT NOT NULL,
         has_preview BOOLEAN NOT NULL DEFAULT FALSE,
         used_at TEXT NOT NULL
       )`,
      `CREATE UNIQUE INDEX files_owner_source_idx ON files (owner_id, source_hash)`,
      // Which saved projects and built-in template edits use each file. A file a published
      // template or a built-in template uses can be read by anyone.
      `CREATE TABLE file_refs (
         pathname TEXT NOT NULL REFERENCES files (pathname) ON DELETE CASCADE,
         project_id TEXT REFERENCES projects (id) ON DELETE CASCADE,
         builtin_id TEXT REFERENCES builtin_template_overrides (id) ON DELETE CASCADE,
         CHECK ((project_id IS NULL) <> (builtin_id IS NULL))
       )`,
      `CREATE UNIQUE INDEX file_refs_project_idx ON file_refs (project_id, pathname) WHERE project_id IS NOT NULL`,
      `CREATE UNIQUE INDEX file_refs_builtin_idx ON file_refs (builtin_id, pathname) WHERE builtin_id IS NOT NULL`,
      `CREATE INDEX file_refs_pathname_idx ON file_refs (pathname)`,
      // When the user's unused files were last cleaned up (at most hourly).
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS files_swept_at TEXT`,
    ],
  },
]

/**
 * Give every project its URL slug. Older rows may share one (saved before names were unique by
 * slug): the most recently saved keeps it, the others get `<slug>~<id>` so the unique index holds
 * without renaming anything. Deterministic, so concurrent runs write the same values.
 */
export async function backfillProjectNameSlugs(db: Database): Promise<void> {
  const { rows } = await db.query<{ id: string; user_id: string; kind: string; name: string }>(
    `SELECT id, user_id, kind, name FROM projects WHERE name_slug IS NULL
     ORDER BY saved_at DESC, id`,
  )
  if (rows.length === 0) return

  const { rows: taken } = await db.query<{ user_id: string; kind: string; name_slug: string }>(
    `SELECT user_id, kind, name_slug FROM projects WHERE name_slug IS NOT NULL`,
  )
  const used = new Set(taken.map((row) => `${row.user_id}\n${row.kind}\n${row.name_slug}`))

  for (const row of rows) {
    const slug = projectNameSlug(row.name)
    const key = `${row.user_id}\n${row.kind}\n${slug}`
    const value = used.has(key) ? `${slug}~${row.id}` : slug
    used.add(`${row.user_id}\n${row.kind}\n${value}`)
    await db.query(`UPDATE projects SET name_slug = $1 WHERE id = $2 AND name_slug IS NULL`, [
      value,
      row.id,
    ])
  }
}

function errorCode(err: unknown): string | undefined {
  return (err as { code?: string } | null)?.code
}

export function isUniqueViolation(err: unknown): boolean {
  return errorCode(err) === '23505'
}

async function appliedVersions(db: Database): Promise<Set<number>> {
  try {
    const { rows } = await db.query<{ version: number }>(`SELECT version FROM schema_migrations`)
    return new Set(rows.map((row) => Number(row.version)))
  } catch (err) {
    if (errorCode(err) !== '42P01') throw err // undefined_table: first run
    await db.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         version INTEGER PRIMARY KEY,
         name TEXT NOT NULL,
         applied_at TEXT NOT NULL
       )`,
    )
    return new Set()
  }
}

/** Bring the database up to date. Costs one query when it already is. */
export async function runMigrations(db: Database, migrations: Migration[] = MIGRATIONS): Promise<void> {
  const applied = await appliedVersions(db)
  for (const migration of migrations) {
    if (applied.has(migration.version)) continue
    const record = {
      text: `INSERT INTO schema_migrations (version, name, applied_at) VALUES ($1, $2, $3)`,
      params: [migration.version, migration.name, new Date().toISOString()],
    }

    if (migration.statements) {
      try {
        await db.transaction([
          { text: `SELECT pg_advisory_xact_lock(${MIGRATION_LOCK_KEY})` },
          record,
          ...migration.statements.map((text) => ({ text })),
        ])
      } catch (err) {
        // Another instance applied it while we waited for the lock.
        if (isUniqueViolation(err)) continue
        throw err
      }
    } else {
      await migration.run!(db)
      await db.query(`${record.text} ON CONFLICT (version) DO NOTHING`, record.params)
    }
  }
}
