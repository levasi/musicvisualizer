import { getDatabase } from '../../utils/database'
import {
  parseProjectPayload,
  rowToMeta,
  serializeProject,
} from '../../utils/projects'
import { requireUser } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Project id is required' })
  }

  const body = await readBody<{ project?: unknown }>(event)
  const project = parseProjectPayload(body?.project)
  const data = serializeProject(project)

  const result = getDatabase()
    .prepare(
      `UPDATE projects SET name = ?, saved_at = ?, data = ? WHERE id = ? AND user_id = ?`,
    )
    .run(project.name, project.savedAt, data, id, user.id)

  if (result.changes === 0) {
    throw createError({ statusCode: 404, statusMessage: 'Project not found' })
  }

  return { project: rowToMeta({ id, name: project.name, saved_at: project.savedAt }) }
})
