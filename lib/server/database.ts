import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Postgres access for the app.
 *
 * - With DATABASE_URL (Production and Preview, set by the Neon integration): Neon over HTTP,
 *   so every server instance on Vercel reads and writes the same database.
 * - Without it (local dev): PGlite, an embedded Postgres stored in data/pglite, so localhost
 *   keeps its own data and needs no database server.
 *
 * Queries use Postgres `$1, $2…` placeholders on both.
 */
export interface QueryResult<T> {
  rows: T[]
  rowCount: number
}

export interface Database {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>>
  /** Run schema statements (no parameters). */
  migrate(statements: string[]): Promise<void>
}

/** Idempotent schema: safe to run on every cold start. */
export const SCHEMA_STATEMENTS = [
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
  // Answers the project/template lists without reading the large `data` column.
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
]

async function createNeonDatabase(url: string): Promise<Database> {
  const { neon } = await import('@neondatabase/serverless')
  const sql = neon(url, { fullResults: true })
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const result = await sql.query(text, params)
      return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 }
    },
    async migrate(statements) {
      // One HTTP round trip for the whole schema.
      await sql.transaction(statements.map((statement) => sql.query(statement)))
    },
  }
}

/** In-process Postgres: a directory for local dev, or memory when `dataDir` is omitted (tests). */
export async function createPgliteDatabase(dataDir?: string): Promise<Database> {
  const { PGlite } = await import('@electric-sql/pglite')
  if (dataDir) mkdirSync(dataDir, { recursive: true })
  const pg = dataDir ? new PGlite(dataDir) : new PGlite()
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const result = await pg.query<T>(text, params)
      return { rows: result.rows, rowCount: result.affectedRows ?? result.rows.length }
    },
    async migrate(statements) {
      await pg.exec(statements.join(';\n'))
    },
  }
}

export function localDatabaseDir(): string {
  return join(process.cwd(), 'data', 'pglite')
}

async function openDatabase(): Promise<Database> {
  const url = process.env.DATABASE_URL
  let db: Database
  if (url) {
    db = await createNeonDatabase(url)
  } else if (process.env.VERCEL === '1') {
    // A database in /tmp would silently lose data on every cold start.
    throw new Error('DATABASE_URL is not set: connect the Neon database to this Vercel environment.')
  } else {
    db = await createPgliteDatabase(localDatabaseDir())
  }
  await db.migrate(SCHEMA_STATEMENTS)
  return db
}

/**
 * Kept on globalThis: dev hot reload re-runs this module, and a second PGlite opened on the same
 * data directory by the same process can corrupt it.
 */
const holder = globalThis as typeof globalThis & { __musicvisualizerDb?: Promise<Database> | null }

export function getDatabase(): Promise<Database> {
  if (!holder.__musicvisualizerDb) {
    holder.__musicvisualizerDb = openDatabase().catch((err) => {
      // Let the next request retry instead of caching the failure.
      holder.__musicvisualizerDb = null
      throw err
    })
  }
  return holder.__musicvisualizerDb
}

/** Point the app at a prepared database (tests). Pass null to go back to the default. */
export function setDatabaseForTests(db: Database | null): void {
  holder.__musicvisualizerDb = db ? Promise.resolve(db) : null
}

/** A migrated in-memory database (tests). */
export async function createTestDatabase(): Promise<Database> {
  const db = await createPgliteDatabase()
  await db.migrate(SCHEMA_STATEMENTS)
  return db
}

export async function queryRows<T>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await (await getDatabase()).query<T>(text, params)).rows
}

export async function queryOne<T>(text: string, params: unknown[] = []): Promise<T | undefined> {
  return (await queryRows<T>(text, params))[0]
}

/** Run a write and return how many rows it changed. */
export async function execute(text: string, params: unknown[] = []): Promise<number> {
  return (await (await getDatabase()).query(text, params)).rowCount
}

export interface UserRow {
  id: string
  email: string
  password_hash: string
  google_id: string | null
  name: string | null
  picture: string | null
  theme: string | null
  created_at: string
}

export const USER_SELECT =
  'SELECT id, email, password_hash, google_id, name, picture, theme, created_at FROM users'
