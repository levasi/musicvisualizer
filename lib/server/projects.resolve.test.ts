import { beforeEach, describe, expect, it } from 'vitest'
import { createTestDatabase, setDatabaseForTests } from '@/lib/server/database'
import { assertUniqueProjectName, resolveProjectIdForUser } from '@/lib/server/projects'

const STARS = '55cd04e4-79de-401f-9e70-1050905151df'
const STARS_TEMPLATE = 'aaaa1111-0000-4000-8000-000000000001'
const SNOW_OLD = 'aaaa1111-0000-4000-8000-000000000002'
const SNOW_NEW = 'bbbb2222-0000-4000-8000-000000000003'
const OTHER_USER = 'cccc3333-0000-4000-8000-000000000004'

beforeEach(async () => {
  const db = await createTestDatabase()
  setDatabaseForTests(db)
  await db.query(
    `INSERT INTO users (id, email, created_at) VALUES
       ('me', 'me@example.com', '2026-01-01'), ('someone-else', 'else@example.com', '2026-01-01')`,
  )
  const insert = (id: string, userId: string, name: string, kind: string, savedAt: string) =>
    db.query(
      `INSERT INTO projects (id, user_id, name, kind, saved_at, data) VALUES ($1, $2, $3, $4, $5, '{}')`,
      [id, userId, name, kind, savedAt],
    )
  await insert(STARS, 'me', 'Stars', 'project', '2026-12-01')
  await insert(STARS_TEMPLATE, 'me', 'Stars', 'template', '2026-12-02')
  // Legacy rows saved before slug-based uniqueness: same URL, different text.
  await insert(SNOW_OLD, 'me', 'White Snow', 'project', '2026-11-01')
  await insert(SNOW_NEW, 'me', 'White snow!', 'project', '2026-12-05')
  await insert(OTHER_USER, 'someone-else', 'Secret', 'project', '2026-12-01')
})

describe('resolveProjectIdForUser', () => {
  it('opens a project by its name slug', async () => {
    expect(await resolveProjectIdForUser('me', 'stars')).toBe(STARS)
  })

  it('opens the template with the same name when editing templates', async () => {
    expect(await resolveProjectIdForUser('me', 'stars', 'template')).toBe(STARS_TEMPLATE)
  })

  it('prefers the most recently saved project when legacy names share a slug', async () => {
    expect(await resolveProjectIdForUser('me', 'white-snow')).toBe(SNOW_NEW)
  })

  it('normalizes the URL segment like names are', async () => {
    expect(await resolveProjectIdForUser('me', 'STARS')).toBe(STARS)
    expect(await resolveProjectIdForUser('me', 'White Snow')).toBe(SNOW_NEW)
  })

  it('still opens earlier id-based links', async () => {
    expect(await resolveProjectIdForUser('me', STARS)).toBe(STARS)
    expect(await resolveProjectIdForUser('me', 'old-name-55cd04e4')).toBe(STARS)
  })

  it('never opens another user’s project', async () => {
    expect(await resolveProjectIdForUser('me', 'secret')).toBeNull()
    expect(await resolveProjectIdForUser('me', OTHER_USER)).toBeNull()
  })

  it('does not guess when an old short id is ambiguous', async () => {
    expect(await resolveProjectIdForUser('me', 'x-aaaa1111')).toBeNull()
  })
})

describe('assertUniqueProjectName', () => {
  it('rejects a name that would share a URL with an existing project', async () => {
    await expect(assertUniqueProjectName('me', 'stars!', 'project')).rejects.toThrow(/“Stars” already exists/)
  })

  it('still saves legacy projects that already share a URL', async () => {
    await expect(assertUniqueProjectName('me', 'White snow!', 'project', SNOW_NEW)).resolves.toBeUndefined()
    await expect(assertUniqueProjectName('me', 'White Snow', 'project', SNOW_OLD)).resolves.toBeUndefined()
  })

  it('allows a new name, another user’s name, or renaming a project to itself', async () => {
    await expect(assertUniqueProjectName('me', 'Fresh', 'project')).resolves.toBeUndefined()
    await expect(assertUniqueProjectName('someone-else', 'Stars', 'project')).resolves.toBeUndefined()
    await expect(assertUniqueProjectName('me', 'STARS', 'project', STARS)).resolves.toBeUndefined()
  })
})
