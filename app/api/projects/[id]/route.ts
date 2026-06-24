import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { getDatabase } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  deserializeProject,
  parseProjectPayload,
  rowToMeta,
  serializeProject,
  type ProjectRow,
} from '@/lib/server/projects'
import { requireUser } from '@/lib/server/session'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Project id is required')

    const row = getDatabase()
      .prepare(`SELECT id, user_id, name, saved_at, data FROM projects WHERE id = ? AND user_id = ?`)
      .get(id, user.id) as ProjectRow | undefined

    if (!row) throw new ApiError(404, 'Project not found')

    return NextResponse.json({ project: deserializeProject(row.data) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Project id is required')

    const body = await request.json()
    const project = parseProjectPayload(body?.project)
    const data = serializeProject(project)

    const result = getDatabase()
      .prepare(`UPDATE projects SET name = ?, saved_at = ?, data = ? WHERE id = ? AND user_id = ?`)
      .run(project.name, project.savedAt, data, id, user.id)

    if (result.changes === 0) throw new ApiError(404, 'Project not found')

    return NextResponse.json({
      project: rowToMeta({ id, name: project.name, saved_at: project.savedAt }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Project id is required')

    const body = await request.json()
    const name = typeof body?.name === 'string' ? body.name.trim() || 'Untitled project' : null
    if (!name) throw new ApiError(400, 'Name is required')

    const result = getDatabase()
      .prepare(`UPDATE projects SET name = ? WHERE id = ? AND user_id = ?`)
      .run(name, id, user.id)

    if (result.changes === 0) throw new ApiError(404, 'Project not found')

    const row = getDatabase()
      .prepare(`SELECT id, name, saved_at FROM projects WHERE id = ?`)
      .get(id) as { id: string; name: string; saved_at: string }

    return NextResponse.json({ project: rowToMeta(row) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Project id is required')

    const result = getDatabase()
      .prepare(`DELETE FROM projects WHERE id = ? AND user_id = ?`)
      .run(id, user.id)

    if (result.changes === 0) throw new ApiError(404, 'Project not found')

    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
