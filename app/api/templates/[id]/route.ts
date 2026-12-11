import { optimizeProjectImages } from '@/lib/server/optimizeImages'
import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { CATALOG_TEMPLATE_SELECT, parseCatalogPayload } from '@/lib/server/catalog'
import { getDatabase } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  deserializeProject,
  parseProjectPayload,
  parseSaveOptions,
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
    if (!id) throw new ApiError(400, 'Template id is required')

    const row = getDatabase()
      .prepare(
        `SELECT id, user_id, name, saved_at, data, kind, source_template_id
         FROM projects
         WHERE id = ? AND user_id = ? AND kind = 'template'`,
      )
      .get(id, user.id) as ProjectRow | undefined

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
    const project = parseProjectPayload(body?.project)
    const { sourceTemplateId } = parseSaveOptions(body)
    const publish = body?.publish !== false
    const catalog = publish ? parseCatalogPayload(body?.catalog) : null
    const data = serializeProject(await optimizeProjectImages({ ...project, audio: null }))

    const result = getDatabase()
      .prepare(
        `UPDATE projects
         SET name = ?, saved_at = ?, data = ?, source_template_id = ?,
             published = ?, catalog_description = ?, catalog_category = ?,
             catalog_tags = ?, catalog_badge = ?, catalog_author = ?, catalog_gradient = ?
         WHERE id = ? AND kind = 'template' AND (user_id = ? OR published = 1)`,
      )
      .run(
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
      )

    if (result.changes === 0) throw new ApiError(404, 'Template not found')

    const row = getDatabase()
      .prepare(`SELECT ${CATALOG_TEMPLATE_SELECT} FROM projects WHERE id = ?`)
      .get(id) as ProjectRow | undefined

    if (!row) throw new ApiError(404, 'Template not found')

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

    const result = getDatabase()
      .prepare(`DELETE FROM projects WHERE id = ? AND kind = 'template' AND published = 1`)
      .run(id)

    if (result.changes === 0) throw new ApiError(404, 'Template not found')

    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
