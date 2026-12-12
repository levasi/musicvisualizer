import Database from 'better-sqlite3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PROJECT_FILE_VERSION } from '@/types/project'

const state = vi.hoisted(() => ({ db: null as unknown as import('better-sqlite3').Database }))

vi.mock('@/lib/server/database', () => ({ getDatabase: () => state.db }))
vi.mock('@/lib/server/session', () => ({ requireUser: async () => ({ id: 'user-1' }) }))

const { GET, PATCH } = await import('./route')

const context = (id: string) => ({ params: Promise.resolve({ id }) })

function insertProject(id: string, name: string) {
  const data = JSON.stringify({
    version: PROJECT_FILE_VERSION,
    name,
    savedAt: '2026-12-01T00:00:00.000Z',
    preset: 'default',
    settings: {},
  })
  state.db
    .prepare(
      `INSERT INTO projects (id, user_id, name, saved_at, data, kind)
       VALUES (?, 'user-1', ?, '2026-12-01T00:00:00.000Z', ?, 'project')`,
    )
    .run(id, name, data)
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

beforeEach(() => {
  state.db = new Database(':memory:')
  state.db.exec(`
    CREATE TABLE projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      saved_at TEXT NOT NULL,
      data TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'project',
      source_template_id TEXT
    );
  `)
})

describe('/api/projects/[id]', () => {
  it('loads a renamed project under its new name', async () => {
    insertProject('p1', 'Old name')

    const res = await rename('p1', 'New name')
    expect(res.status).toBe(200)

    const { project, meta } = await load('p1')
    expect(meta.name).toBe('New name')
    expect(project.name).toBe('New name')
  })

  it('writes the new name into the stored project data', async () => {
    insertProject('p1', 'Old name')
    await rename('p1', 'New name')

    const row = state.db.prepare(`SELECT data FROM projects WHERE id = 'p1'`).get() as { data: string }
    expect(JSON.parse(row.data).name).toBe('New name')
  })

  it('prefers the row name for projects renamed before the data was kept in sync', async () => {
    insertProject('p1', 'Old name')
    state.db.prepare(`UPDATE projects SET name = 'Renamed earlier' WHERE id = 'p1'`).run()

    const { project } = await load('p1')
    expect(project.name).toBe('Renamed earlier')
  })

  it('rejects a name another project already uses and keeps the old one', async () => {
    insertProject('p1', 'Old name')
    insertProject('p2', 'Taken')

    const res = await rename('p1', 'taken')
    expect(res.status).toBe(409)

    const { project } = await load('p1')
    expect(project.name).toBe('Old name')
  })
})
