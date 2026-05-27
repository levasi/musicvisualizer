import { getDatabase } from '../../utils/database'
import { requireUser } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Project id is required' })
  }

  const result = getDatabase()
    .prepare(`DELETE FROM projects WHERE id = ? AND user_id = ?`)
    .run(id, user.id)

  if (result.changes === 0) {
    throw createError({ statusCode: 404, statusMessage: 'Project not found' })
  }

  return { ok: true }
})
