import Database from 'better-sqlite3'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = new Database(':memory:')
vi.mock('@/lib/server/database', () => ({ getDatabase: () => db }))
vi.mock('./database', () => ({ getDatabase: () => db }))

const { assertUniqueProjectName, resolveProjectIdForUser } = await import('@/lib/server/projects')

const STARS = '55cd04e4-79de-401f-9e70-1050905151df'
const STARS_TEMPLATE = 'aaaa1111-0000-4000-8000-000000000001'
const SNOW_OLD = 'aaaa1111-0000-4000-8000-000000000002'
const SNOW_NEW = 'bbbb2222-0000-4000-8000-000000000003'
const OTHER_USER = 'cccc3333-0000-4000-8000-000000000004'

beforeEach(() => {
  db.exec(`DROP TABLE IF EXISTS projects;
    CREATE TABLE projects (id TEXT PRIMARY KEY, user_id TEXT, name TEXT, kind TEXT, saved_at TEXT)`)
  const insert = db.prepare('INSERT INTO projects VALUES (?, ?, ?, ?, ?)')
  insert.run(STARS, 'me', 'Stars', 'project', '2026-12-01')
  insert.run(STARS_TEMPLATE, 'me', 'Stars', 'template', '2026-12-02')
  // Legacy rows saved before slug-based uniqueness: same URL, different text.
  insert.run(SNOW_OLD, 'me', 'White Snow', 'project', '2026-11-01')
  insert.run(SNOW_NEW, 'me', 'White snow!', 'project', '2026-12-05')
  insert.run(OTHER_USER, 'someone-else', 'Secret', 'project', '2026-12-01')
})

describe('resolveProjectIdForUser', () => {
  it('opens a project by its name slug', () => {
    expect(resolveProjectIdForUser('me', 'stars')).toBe(STARS)
  })

  it('opens the template with the same name when editing templates', () => {
    expect(resolveProjectIdForUser('me', 'stars', 'template')).toBe(STARS_TEMPLATE)
  })

  it('prefers the most recently saved project when legacy names share a slug', () => {
    expect(resolveProjectIdForUser('me', 'white-snow')).toBe(SNOW_NEW)
  })

  it('normalizes the URL segment like names are', () => {
    expect(resolveProjectIdForUser('me', 'STARS')).toBe(STARS)
    expect(resolveProjectIdForUser('me', 'White Snow')).toBe(SNOW_NEW)
  })

  it('still opens earlier id-based links', () => {
    expect(resolveProjectIdForUser('me', STARS)).toBe(STARS)
    expect(resolveProjectIdForUser('me', 'old-name-55cd04e4')).toBe(STARS)
  })

  it('never opens another user’s project', () => {
    expect(resolveProjectIdForUser('me', 'secret')).toBeNull()
    expect(resolveProjectIdForUser('me', OTHER_USER)).toBeNull()
  })

  it('does not guess when an old short id is ambiguous', () => {
    expect(resolveProjectIdForUser('me', 'x-aaaa1111')).toBeNull()
  })
})

describe('assertUniqueProjectName', () => {
  it('rejects a name that would share a URL with an existing project', () => {
    expect(() => assertUniqueProjectName('me', 'stars!', 'project')).toThrow(/“Stars” already exists/)
  })

  it('still saves legacy projects that already share a URL', () => {
    expect(() => assertUniqueProjectName('me', 'White snow!', 'project', SNOW_NEW)).not.toThrow()
    expect(() => assertUniqueProjectName('me', 'White Snow', 'project', SNOW_OLD)).not.toThrow()
  })

  it('allows a new name, another user’s name, or renaming a project to itself', () => {
    expect(() => assertUniqueProjectName('me', 'Fresh', 'project')).not.toThrow()
    expect(() => assertUniqueProjectName('someone-else', 'Stars', 'project')).not.toThrow()
    expect(() => assertUniqueProjectName('me', 'STARS', 'project', STARS)).not.toThrow()
  })
})
