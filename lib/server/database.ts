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

  migrateUsersSchema(database)
  migrateProjectsSchema(database)
  migrateHiddenBuiltinSchema(database)
  migrateBuiltinOverridesSchema(database)
  migrateShaderPresetsSchema(database)
  migrateObject3DTemplatesSchema(database)
}

function migrateObject3DTemplatesSchema(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS object3d_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      data TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)
}

function migrateShaderPresetsSchema(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS shader_presets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      data TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)
}

function migrateBuiltinOverridesSchema(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS builtin_template_overrides (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)
}

function migrateHiddenBuiltinSchema(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS hidden_builtin_templates (
      id TEXT PRIMARY KEY,
      hidden_at TEXT NOT NULL
    );
  `)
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
  if (!names.has('published')) {
    database.exec(`ALTER TABLE projects ADD COLUMN published INTEGER NOT NULL DEFAULT 0`)
  }
  if (!names.has('catalog_description')) {
    database.exec(`ALTER TABLE projects ADD COLUMN catalog_description TEXT`)
  }
  if (!names.has('catalog_category')) {
    database.exec(`ALTER TABLE projects ADD COLUMN catalog_category TEXT`)
  }
  if (!names.has('catalog_tags')) {
    database.exec(`ALTER TABLE projects ADD COLUMN catalog_tags TEXT`)
  }
  if (!names.has('catalog_badge')) {
    database.exec(`ALTER TABLE projects ADD COLUMN catalog_badge TEXT`)
  }
  if (!names.has('catalog_author')) {
    database.exec(`ALTER TABLE projects ADD COLUMN catalog_author TEXT`)
  }
  if (!names.has('catalog_gradient')) {
    database.exec(`ALTER TABLE projects ADD COLUMN catalog_gradient TEXT`)
  }
  // Covering index for the project/template lists. Columns added by ALTER TABLE sit after the
  // multi-MB `data` column on disk, so reading `kind` from the row walks every project's data;
  // answering the list from this index never touches it.
  database.exec(
    `CREATE INDEX IF NOT EXISTS projects_user_kind_list_idx
     ON projects (user_id, kind, saved_at, id, name, source_template_id)`,
  )
}

function migrateUsersSchema(database: Database.Database) {
  const columns = database.prepare('PRAGMA table_info(users)').all() as { name: string }[]
  const names = new Set(columns.map((column) => column.name))
  if (!names.has('google_id')) {
    database.exec('ALTER TABLE users ADD COLUMN google_id TEXT')
    database.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_idx ON users (google_id) WHERE google_id IS NOT NULL',
    )
  }
  if (!names.has('picture')) {
    database.exec('ALTER TABLE users ADD COLUMN picture TEXT')
  }
  if (!names.has('theme')) {
    database.exec('ALTER TABLE users ADD COLUMN theme TEXT')
  }
}

export function getDatabasePath(): string {
  // Vercel serverless only allows writes under /tmp
  const dir =
    process.env.VERCEL === '1'
      ? join('/tmp', 'musicvisualizer')
      : join(process.cwd(), 'data')
  mkdirSync(dir, { recursive: true })
  return join(dir, 'app.sqlite')
}

export function getDatabase(): Database.Database {
  if (db) return db

  const path = getDatabasePath()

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
  picture: string | null
  theme: string | null
  created_at: string
}

export const USER_SELECT =
  'SELECT id, email, password_hash, google_id, name, picture, theme, created_at FROM users'
