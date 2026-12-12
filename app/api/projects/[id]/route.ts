import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { getDatabase } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  deserializeProject,
  parseProjectPayload,
  parseSaveOptions,
  rowToMeta,
  serializeProject,
  assertUniqueProjectName,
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
      .prepare(
        `SELECT id, user_id, name, saved_at, data, kind, source_template_id
         FROM projects WHERE id = ? AND user_id = ?`,
      )
      .get(id, user.id) as ProjectRow | undefined

    if (!row) throw new ApiError(404, 'Project not found')

    return NextResponse.json({
      // The row's name is authoritative: renames update it without re-saving the project.
      project: { ...deserializeProject(row.data), name: row.name },
      meta: rowToMeta(row),
    })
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
    const { kind, sourceTemplateId } = parseSaveOptions(body)
    const data = serializeProject(project)

    assertUniqueProjectName(user.id, project.name, kind, id)

    const result = getDatabase()
      .prepare(
        `UPDATE projects SET name = ?, saved_at = ?, data = ?, kind = ?, source_template_id = ?
         WHERE id = ? AND user_id = ?`,
      )
      .run(project.name, project.savedAt, data, kind, sourceTemplateId, id, user.id)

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

    const existing = getDatabase()
      .prepare(`SELECT kind FROM projects WHERE id = ? AND user_id = ?`)
      .get(id, user.id) as { kind: string } | undefined
    if (!existing) throw new ApiError(404, 'Project not found')

    const kind = existing.kind === 'template' ? 'template' : 'project'
    assertUniqueProjectName(user.id, name, kind, id)

    // Keep the name stored inside the project data in step with the column.
    const result = getDatabase()
      .prepare(
        `UPDATE projects SET name = ?, data = json_set(data, '$.name', ?)
         WHERE id = ? AND user_id = ?`,
      )
      .run(name, name, id, user.id)

    if (result.changes === 0) throw new ApiError(404, 'Project not found')

    const row = getDatabase()
      .prepare(`SELECT id, name, saved_at, kind, source_template_id FROM projects WHERE id = ?`)
      .get(id) as {
      id: string
      name: string
      saved_at: string
      kind: string
      source_template_id: string | null
    }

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
