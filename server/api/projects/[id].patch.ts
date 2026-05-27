import { getDatabase } from '../../utils/database'
import { type ProjectRow, rowToMeta } from '../../utils/projects'
import { requireUser } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Project id is required' })
  }

  const body = await readBody<{ name?: string }>(event)
  const name = body?.name?.trim()
  if (!name) {
    throw createError({ statusCode: 400, statusMessage: 'Project name is required' })
  }

  const row = getDatabase()
    .prepare(`SELECT id, name, saved_at, data FROM projects WHERE id = ? AND user_id = ?`)
    .get(id, user.id) as Pick<ProjectRow, 'id' | 'name' | 'saved_at' | 'data'> | undefined

  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Project not found' })
  }

  let data = row.data
  try {
    const parsed = JSON.parse(row.data) as { name?: string; savedAt?: string }
    parsed.name = name
    parsed.savedAt = new Date().toISOString()
    data = JSON.stringify(parsed)
  } catch {
    throw createError({ statusCode: 500, statusMessage: 'Corrupt project data' })
  }

  const savedAt = new Date().toISOString()
  getDatabase()
    .prepare(`UPDATE projects SET name = ?, saved_at = ?, data = ? WHERE id = ? AND user_id = ?`)
    .run(name, savedAt, data, id, user.id)

  return { project: rowToMeta({ id, name, saved_at: savedAt }) }
})
