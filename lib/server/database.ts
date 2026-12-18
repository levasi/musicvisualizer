import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { runMigrations } from './migrations'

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

export interface Statement {
  text: string
  params?: unknown[]
}

export interface Database {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>>
  /** Run statements atomically, in one round trip on Neon. */
  transaction(statements: Statement[]): Promise<QueryResult<Record<string, unknown>>[]>
}

async function createNeonDatabase(url: string): Promise<Database> {
  const { neon } = await import('@neondatabase/serverless')
  const sql = neon(url, { fullResults: true })
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const result = await sql.query(text, params)
      return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 }
    },
    async transaction(statements) {
      const results = await sql.transaction(
        statements.map((statement) => sql.query(statement.text, statement.params ?? [])),
      )
      return results.map((result) => ({ rows: result.rows, rowCount: result.rowCount ?? 0 }))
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
    async transaction(statements) {
      return pg.transaction(async (tx) => {
        const results: QueryResult<Record<string, unknown>>[] = []
        for (const statement of statements) {
          const result = await tx.query<Record<string, unknown>>(statement.text, statement.params ?? [])
          results.push({ rows: result.rows, rowCount: result.affectedRows ?? result.rows.length })
        }
        return results
      })
    },
  }
}

export function localDatabaseDir(): string {
  return process.env.PGLITE_DIR || join(process.cwd(), 'data', 'pglite')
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
  await runMigrations(db)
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
  await runMigrations(db)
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
