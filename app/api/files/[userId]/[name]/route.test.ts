import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestDatabase, queryOne, setDatabaseForTests } from '@/lib/server/database'
import { storeFileBytes, withFileRefs } from '@/lib/server/files/files'

const session = vi.hoisted(() => ({ user: null as { id: string } | null }))
vi.mock('@/lib/server/session', () => ({ getCurrentUser: async () => session.user }))

const { GET } = await import('./route')

let dir: string
let url: string

const get = (path: string, headers: Record<string, string> = {}) => {
  const [, , , userId = '', name = ''] = path.split('/')
  return GET(new Request(`http://localhost${path}`, { headers }), {
    params: Promise.resolve({ userId, name }),
  })
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mv-files-route-'))
  vi.stubEnv('FILES_DIR', dir)
  vi.stubEnv('FILES_READ_WRITE_TOKEN', '')
  setDatabaseForTests(await createTestDatabase())
  await queryOne(`INSERT INTO users (id, email, created_at) VALUES ('bob', 'bob@example.com', '2026')`)
  url = (await storeFileBytes('bob', Buffer.from('0123456789'), 'audio/mpeg', 'mp3')).url
})

afterEach(async () => {
  session.user = null
  vi.unstubAllEnvs()
  setDatabaseForTests(null)
  await rm(dir, { recursive: true, force: true })
})

describe('GET /api/files/[userId]/[name]', () => {
  it('serves the owner, with byte ranges for media', async () => {
    session.user = { id: 'bob' }
    const full = await get(url)
    expect(full.status).toBe(200)
    expect(await full.text()).toBe('0123456789')
    expect(full.headers.get('cache-control')).toContain('private')

    const part = await get(url, { range: 'bytes=2-4' })
    expect(part.status).toBe(206)
    expect(part.headers.get('content-range')).toBe('bytes 2-4/10')
    expect(await part.text()).toBe('234')
  })

  it('hides private files from everyone else, until a published template uses them', async () => {
    session.user = { id: 'alice' }
    expect((await get(url)).status).toBe(404)
    session.user = null
    expect((await get(url)).status).toBe(404)

    await queryOne(
      withFileRefs(
        `INSERT INTO projects (id, user_id, name, name_slug, saved_at, data, kind, published)
         VALUES ('t', 'bob', 'T', 't', '2026', '{}', 'template', 1) RETURNING id`,
        'project_id',
        '$1',
      ),
      [[`files/${url.slice('/api/files/'.length)}`]],
    )
    expect((await get(url)).status).toBe(200)
  })

  it('404s for names that are not stored files', async () => {
    session.user = { id: 'bob' }
    expect((await get('/api/files/bob/..%2Fsecret')).status).toBe(404)
    expect((await get('/api/files/bob/notahash.mp3')).status).toBe(404)
  })
})
