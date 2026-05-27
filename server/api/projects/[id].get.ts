import { getDatabase } from '../../utils/database'
import { deserializeProject, type ProjectRow } from '../../utils/projects'
import { requireUser } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Project id is required' })
  }

  const row = getDatabase()
    .prepare(`SELECT id, user_id, name, saved_at, data FROM projects WHERE id = ? AND user_id = ?`)
    .get(id, user.id) as ProjectRow | undefined

  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Project not found' })
  }

  return { project: deserializeProject(row.data) }
})
