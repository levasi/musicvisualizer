import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

let db: Database.Database | null = null

function initSchema(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      name TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);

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
  name: string | null
  created_at: string
}
