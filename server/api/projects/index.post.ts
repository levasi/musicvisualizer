import { randomUUID } from 'node:crypto'
import { getDatabase } from '../../utils/database'
import {
  parseProjectPayload,
  rowToMeta,
  serializeProject,
} from '../../utils/projects'
import { requireUser } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody<{ project?: unknown }>(event)
  const project = parseProjectPayload(body?.project)
  const data = serializeProject(project)
  const id = randomUUID()

  getDatabase()
    .prepare(
      `INSERT INTO projects (id, user_id, name, saved_at, data) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(id, user.id, project.name, project.savedAt, data)

  return { project: rowToMeta({ id, name: project.name, saved_at: project.savedAt }) }
})
