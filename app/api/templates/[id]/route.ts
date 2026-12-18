import { after, NextResponse } from 'next/server'
import { prepareProjectFiles, sweepUserFiles, withFileRefs } from '@/lib/server/files/files'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { CATALOG_TEMPLATE_SELECT, parseCatalogPayload } from '@/lib/server/catalog'
import { execute, queryOne } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  deserializeProject,
  parseProjectPayload,
  parseSaveOptions,
  rowToMeta,
  serializeProject,
  withUniqueProjectName,
  type ProjectRow,
  nameSlugUpdate,
} from '@/lib/server/projects'
import { projectNameSlug } from '@/features/project/projectName'
import { requireUser } from '@/lib/server/session'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Template id is required')

    const row = await queryOne<ProjectRow>(
      `SELECT id, user_id, name, saved_at, data, kind, source_template_id
       FROM projects
       WHERE id = $1 AND user_id = $2 AND kind = 'template'`,
      [id, user.id],
    )

    if (!row) throw new ApiError(404, 'Template not found')

    return NextResponse.json({
      template: rowToMeta(row),
      project: deserializeProject(row.data),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can update catalog templates')
    }

    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Template id is required')

    const body = await request.json()
    const parsed = parseProjectPayload(body?.project)
    const { sourceTemplateId } = parseSaveOptions(body)
    const publish = body?.publish !== false
    const catalog = publish ? parseCatalogPayload(body?.catalog) : null
    const { project, pathnames } = await prepareProjectFiles(user.id, { ...parsed, audio: null })
    const data = serializeProject(project)

    const row = await withUniqueProjectName({ userId: user.id, kind: 'template', name: project.name }, () =>
      queryOne<ProjectRow>(
        withFileRefs(
          `UPDATE projects
       SET name = $1, saved_at = $2, data = $3, source_template_id = $4,
           published = $5, catalog_description = $6, catalog_category = $7,
           catalog_tags = $8, catalog_badge = $9, catalog_author = $10, catalog_gradient = $11,
           name_slug = ${nameSlugUpdate('$14')}
       WHERE id = $12 AND kind = 'template' AND (user_id = $13 OR published = 1)
       RETURNING ${CATALOG_TEMPLATE_SELECT}`,
          'project_id',
          '$15',
        ),
        [
          project.name,
          project.savedAt,
          data,
          sourceTemplateId,
          publish ? 1 : 0,
          catalog?.description ?? null,
          catalog?.category ?? null,
          catalog ? JSON.stringify(catalog.tags) : null,
          catalog?.badge ?? null,
          catalog?.author ?? null,
          catalog?.gradientClass ?? null,
          id,
          user.id,
          projectNameSlug(project.name),
          pathnames,
        ],
      ),
    )

    if (!row) throw new ApiError(404, 'Template not found')
    after(() => sweepUserFiles(user.id))

    return NextResponse.json({
      template: rowToMeta(row),
      project: deserializeProject(row.data),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can delete catalog templates')
    }

    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Template id is required')

    const changed = await execute(
      `DELETE FROM projects WHERE id = $1 AND kind = 'template' AND published = 1`,
      [id],
    )

    if (changed === 0) throw new ApiError(404, 'Template not found')

    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
