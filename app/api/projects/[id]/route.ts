import { after, NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { execute, queryOne } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import { prepareProjectFiles, sweepUserFiles, withFileRefs } from '@/lib/server/files/files'
import {
  deserializeProject,
  parseProjectPayload,
  parseSaveOptions,
  rowToMeta,
  serializeProject,
  withUniqueProjectName,
  type ProjectListRow,
  type ProjectRow,
  nameSlugUpdate,
  PROJECT_LIST_COLUMNS,
} from '@/lib/server/projects'
import { projectNameSlug } from '@/features/project/projectName'
import { requireUser } from '@/lib/server/session'
import type { ProjectKind } from '@/types/template'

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
    const parsed = parseProjectPayload(body?.project)
    const { kind, sourceTemplateId } = parseSaveOptions(body)
    const { project, pathnames } = await prepareProjectFiles(user.id, parsed)
    const data = serializeProject(project)

    const row = await withUniqueProjectName({ userId: user.id, kind, name: project.name }, () =>
      queryOne<ProjectListRow>(
        withFileRefs(
          `UPDATE projects
           SET name = $1, name_slug = ${nameSlugUpdate('$8')}, saved_at = $2, data = $3, kind = $4,
               source_template_id = $5
           WHERE id = $6 AND user_id = $7
           RETURNING ${PROJECT_LIST_COLUMNS}`,
          'project_id',
          '$9',
        ),
        [
          project.name,
          project.savedAt,
          data,
          kind,
          sourceTemplateId,
          id,
          user.id,
          projectNameSlug(project.name),
          pathnames,
        ],
      ),
    )
    if (!row) throw new ApiError(404, 'Project not found')
    after(() => sweepUserFiles(user.id))

    return NextResponse.json({ project: rowToMeta(row) })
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

    // Keep the name stored inside the project data in step with the column.
    // Only a clash needs the kind (for the message).
    const kind = async () =>
      (await queryOne<{ kind: ProjectKind }>(`SELECT kind FROM projects WHERE id = $1`, [id]))
        ?.kind ?? 'project'
    const row = await withUniqueProjectName({ userId: user.id, kind, name }, () =>
      queryOne<ProjectListRow>(
        `UPDATE projects
         SET name = $1, name_slug = ${nameSlugUpdate('$4')},
             data = jsonb_set(data::jsonb, '{name}', to_jsonb($1::text))::text
         WHERE id = $2 AND user_id = $3
         RETURNING ${PROJECT_LIST_COLUMNS}`,
        [name, id, user.id, projectNameSlug(name)],
      ),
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
    after(() => sweepUserFiles(user.id))

    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
