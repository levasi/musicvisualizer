import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { execute, queryOne } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import { optimizeProjectImages } from '@/lib/server/optimizeImages'
import {
  deserializeProject,
  parseProjectPayload,
  parseSaveOptions,
  rowToMeta,
  serializeProject,
  assertUniqueProjectName,
  type ProjectListRow,
  type ProjectRow,
} from '@/lib/server/projects'
import { requireUser } from '@/lib/server/session'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Project id is required')

    const row = await queryOne<ProjectRow>(
      `SELECT id, user_id, name, saved_at, data, kind, source_template_id
       FROM projects WHERE id = $1 AND user_id = $2`,
      [id, user.id],
    )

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
    const data = serializeProject(await optimizeProjectImages(project))

    await assertUniqueProjectName(user.id, project.name, kind, id)

    const changed = await execute(
      `UPDATE projects SET name = $1, saved_at = $2, data = $3, kind = $4, source_template_id = $5
       WHERE id = $6 AND user_id = $7`,
      [project.name, project.savedAt, data, kind, sourceTemplateId, id, user.id],
    )

    if (changed === 0) throw new ApiError(404, 'Project not found')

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

    const existing = await queryOne<{ kind: string }>(
      `SELECT kind FROM projects WHERE id = $1 AND user_id = $2`,
      [id, user.id],
    )
    if (!existing) throw new ApiError(404, 'Project not found')

    const kind = existing.kind === 'template' ? 'template' : 'project'
    await assertUniqueProjectName(user.id, name, kind, id)

    // Keep the name stored inside the project data in step with the column.
    const changed = await execute(
      `UPDATE projects SET name = $1, data = jsonb_set(data::jsonb, '{name}', to_jsonb($1::text))::text
       WHERE id = $2 AND user_id = $3`,
      [name, id, user.id],
    )

    if (changed === 0) throw new ApiError(404, 'Project not found')

    const row = await queryOne<ProjectListRow>(
      `SELECT id, name, saved_at, kind, source_template_id FROM projects WHERE id = $1`,
      [id],
    )
    if (!row) throw new ApiError(404, 'Project not found')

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

    const changed = await execute(`DELETE FROM projects WHERE id = $1 AND user_id = $2`, [
      id,
      user.id,
    ])

    if (changed === 0) throw new ApiError(404, 'Project not found')

    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
