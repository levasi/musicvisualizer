import { describe, expect, it } from 'vitest'
import { createPgliteDatabase } from './database'
import { MIGRATIONS, runMigrations, type Migration } from './migrations'

describe('runMigrations', () => {
  it('applies every migration once and records it', async () => {
    const db = await createPgliteDatabase()
    await runMigrations(db)
    await runMigrations(db)
    const { rows } = await db.query<{ version: number }>(
      'SELECT version FROM schema_migrations ORDER BY version',
    )
    expect(rows.map((row) => Number(row.version))).toEqual(MIGRATIONS.map((m) => m.version))
  })

  it('upgrades a database created before versioning without losing data', async () => {
    const db = await createPgliteDatabase()
    // The unversioned schema: version 1's tables, with data, and no schema_migrations.
    await db.transaction(MIGRATIONS[0].statements!.map((text) => ({ text })))
    await db.query(`INSERT INTO users (id, email, created_at) VALUES ('u', 'u@x.com', '2026')`)
    await db.query(
      `INSERT INTO projects (id, user_id, name, saved_at, data) VALUES
         ('a', 'u', 'Snow', '2026-01-01', '{}'), ('b', 'u', 'snow!', '2026-02-01', '{}')`,
    )

    await runMigrations(db)

    const { rows } = await db.query<{ id: string; name_slug: string }>(
      'SELECT id, name_slug FROM projects ORDER BY id',
    )
    // The most recently saved keeps the slug; the older duplicate gets a unique suffix.
    expect(rows).toEqual([
      { id: 'a', name_slug: 'snow~a' },
      { id: 'b', name_slug: 'snow' },
    ])
  })

  it('rolls back a failing migration so it runs again next time', async () => {
    const db = await createPgliteDatabase()
    await runMigrations(db)
    const broken: Migration = {
      version: 999,
      name: 'broken',
      statements: ['CREATE TABLE half_done (id INT)', 'SELECT * FROM missing_table'],
    }
    await expect(runMigrations(db, [...MIGRATIONS, broken])).rejects.toBeTruthy()
    const { rows } = await db.query(
      `SELECT 1 FROM information_schema.tables WHERE table_name = 'half_done'`,
    )
    expect(rows).toHaveLength(0)
  })
})
