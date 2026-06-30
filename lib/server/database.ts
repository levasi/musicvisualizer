import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

let db: Database.Database | null = null

function initSchema(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL DEFAULT '',
      google_id TEXT,
      name TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);
    CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_idx ON users (google_id) WHERE google_id IS NOT NULL;

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      saved_at TEXT NOT NULL,
      data TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS projects_user_id_idx ON projects (user_id);
    CREATE INDEX IF NOT EXISTS projects_user_saved_at_idx ON projects (user_id, saved_at);
  `)

  migrateUsersSchema(database)
  migrateProjectsSchema(database)
}

function migrateProjectsSchema(database: Database.Database) {
  const columns = database.prepare('PRAGMA table_info(projects)').all() as { name: string }[]
  const names = new Set(columns.map((column) => column.name))
  if (!names.has('kind')) {
    database.exec(`ALTER TABLE projects ADD COLUMN kind TEXT NOT NULL DEFAULT 'project'`)
  }
  if (!names.has('source_template_id')) {
    database.exec(`ALTER TABLE projects ADD COLUMN source_template_id TEXT`)
  }
}

function migrateUsersSchema(database: Database.Database) {
  const columns = database.prepare('PRAGMA table_info(users)').all() as { name: string }[]
  const hasGoogleId = columns.some((column) => column.name === 'google_id')
  if (!hasGoogleId) {
    database.exec('ALTER TABLE users ADD COLUMN google_id TEXT')
    database.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_idx ON users (google_id) WHERE google_id IS NOT NULL',
    )
  }
}

export function getDatabase(): Database.Database {
  if (db) return db

  const dir = join(process.cwd(), 'data')
  mkdirSync(dir, { recursive: true })
  const path = join(dir, 'app.sqlite')

  db = new Database(path)
  db.pragma('journal_mode = WAL')
  initSchema(db)
  return db
}

export interface UserRow {
  id: string
  email: string
  password_hash: string
  google_id: string | null
  name: string | null
  created_at: string
}
