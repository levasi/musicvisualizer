import { optimizeProjectImages } from '@/lib/server/optimizeImages'
import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { parseCatalogPayload } from '@/lib/server/catalog'
import { execute, queryOne, queryRows } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  parseProjectPayload,
  parseSaveOptions,
  rowToMeta,
  serializeProject,
  type ProjectListRow,
} from '@/lib/server/projects'
import { requireUser } from '@/lib/server/session'

export async function GET() {
  try {
    const user = await requireUser()
    const rows = await queryRows<ProjectListRow>(
      `SELECT id, name, saved_at, kind, source_template_id
       FROM projects
       WHERE user_id = $1 AND kind = 'template'
       ORDER BY saved_at DESC`,
      [user.id],
    )

    return NextResponse.json({ templates: rows.map(rowToMeta) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser()
    const body = await request.json()
    const project = parseProjectPayload(body?.project)
    const { sourceTemplateId } = parseSaveOptions(body)
    const publish = Boolean(body?.publish)
    const catalog = publish ? parseCatalogPayload(body?.catalog) : null

    if (publish && !isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can publish templates to the catalog')
    }

    const data = serializeProject(await optimizeProjectImages({ ...project, audio: null }))
    const id = randomUUID()

    await execute(
      `INSERT INTO projects (
         id, user_id, name, saved_at, data, kind, source_template_id,
         published, catalog_description, catalog_category, catalog_tags,
         catalog_badge, catalog_author, catalog_gradient
       )
       VALUES ($1, $2, $3, $4, $5, 'template', $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        id,
        user.id,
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
      ],
    )

    const row = await queryOne<ProjectListRow>(
      `SELECT id, name, saved_at, kind, source_template_id FROM projects WHERE id = $1`,
      [id],
    )

    return NextResponse.json({
      template: rowToMeta(row ?? { id, name: project.name, saved_at: project.savedAt, kind: 'template' }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
