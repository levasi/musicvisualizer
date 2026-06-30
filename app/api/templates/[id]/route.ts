import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { getDatabase } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import { deserializeProject, rowToMeta } from '@/lib/server/projects'
import { requireUser } from '@/lib/server/session'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Template id is required')

    const row = getDatabase()
      .prepare(
        `SELECT id, user_id, name, saved_at, data, kind, source_template_id
         FROM projects
         WHERE id = ? AND user_id = ? AND kind = 'template'`,
      )
      .get(id, user.id) as
      | {
          id: string
          user_id: string
          name: string
          saved_at: string
          data: string
          kind: string
          source_template_id: string | null
        }
      | undefined

    if (!row) throw new ApiError(404, 'Template not found')

    return NextResponse.json({
      template: rowToMeta(row),
      project: deserializeProject(row.data),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
