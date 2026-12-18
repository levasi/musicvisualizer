import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PROJECT_FILE_VERSION } from '@/types/project'
import { createTestDatabase, setDatabaseForTests, type Database } from '@/lib/server/database'
import { projectNameSlug } from '@/features/project/projectName'

let db: Database

vi.mock('@/lib/server/session', () => ({ requireUser: async () => ({ id: 'user-1' }) }))

const { GET, PATCH } = await import('./route')

const context = (id: string) => ({ params: Promise.resolve({ id }) })

async function insertProject(id: string, name: string) {
  const data = JSON.stringify({
    version: PROJECT_FILE_VERSION,
    name,
    savedAt: '2026-12-01T00:00:00.000Z',
    preset: 'default',
    settings: {},
  })
  await db.query(
    `INSERT INTO projects (id, user_id, name, name_slug, saved_at, data, kind)
     VALUES ($1, 'user-1', $2, $4, '2026-12-01T00:00:00.000Z', $3, 'project')`,
    [id, name, data, projectNameSlug(name)],
  )
}

async function rename(id: string, name: string) {
  return PATCH(
    new Request(`http://test/api/projects/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }),
    context(id),
  )
}

async function load(id: string) {
  const res = await GET(new Request(`http://test/api/projects/${id}`), context(id))
  return (await res.json()) as { project: { name: string }; meta: { name: string } }
}

beforeEach(async () => {
  db = await createTestDatabase()
  setDatabaseForTests(db)
  await db.query(
    `INSERT INTO users (id, email, created_at) VALUES ('user-1', 'user@example.com', '2026-12-01')`,
  )
})

describe('/api/projects/[id]', () => {
  it('loads a renamed project under its new name', async () => {
    await insertProject('p1', 'Old name')

    const res = await rename('p1', 'New name')
    expect(res.status).toBe(200)

    const { project, meta } = await load('p1')
    expect(meta.name).toBe('New name')
    expect(project.name).toBe('New name')
  })

  it('writes the new name into the stored project data', async () => {
    await insertProject('p1', 'Old name')
    await rename('p1', 'New name')

    const { rows } = await db.query<{ data: string }>(`SELECT data FROM projects WHERE id = 'p1'`)
    expect(JSON.parse(rows[0].data).name).toBe('New name')
  })

  it('prefers the row name for projects renamed before the data was kept in sync', async () => {
    await insertProject('p1', 'Old name')
    await db.query(`UPDATE projects SET name = 'Renamed earlier' WHERE id = 'p1'`)

    const { project } = await load('p1')
    expect(project.name).toBe('Renamed earlier')
  })

  it('rejects a name another project already uses and keeps the old one', async () => {
    await insertProject('p1', 'Old name')
    await insertProject('p2', 'Taken')

    const res = await rename('p1', 'taken')
    expect(res.status).toBe(409)

    const { project } = await load('p1')
    expect(project.name).toBe('Old name')
  })
})
