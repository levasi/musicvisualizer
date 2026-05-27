import { getDatabase } from '../../utils/database'
import {
  type ProjectRow,
  rowToMeta,
} from '../../utils/projects'
import { requireUser } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)

  const rows = getDatabase()
    .prepare(
      `SELECT id, name, saved_at FROM projects WHERE user_id = ? ORDER BY saved_at DESC`,
    )
    .all(user.id) as Pick<ProjectRow, 'id' | 'name' | 'saved_at'>[]

  return { projects: rows.map(rowToMeta) }
})
