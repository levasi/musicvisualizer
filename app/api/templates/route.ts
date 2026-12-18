import { randomUUID } from 'node:crypto'
import { after, NextResponse } from 'next/server'
import { prepareProjectFiles, sweepUserFiles, withFileRefs } from '@/lib/server/files/files'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { parseCatalogPayload } from '@/lib/server/catalog'
import { queryOne, queryRows } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  parseProjectPayload,
  parseSaveOptions,
  rowToMeta,
  serializeProject,
  withUniqueProjectName,
  type ProjectListRow,
  PROJECT_LIST_COLUMNS,
} from '@/lib/server/projects'
import { projectNameSlug } from '@/features/project/projectName'
import { requireUser } from '@/lib/server/session'

export async function GET() {
  try {
    const user = await requireUser()
    const rows = await queryRows<ProjectListRow>(
      `SELECT ${PROJECT_LIST_COLUMNS}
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
    const parsed = parseProjectPayload(body?.project)
    const { sourceTemplateId } = parseSaveOptions(body)
    const publish = Boolean(body?.publish)
    const catalog = publish ? parseCatalogPayload(body?.catalog) : null

    if (publish && !isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can publish templates to the catalog')
    }

    const { project, pathnames } = await prepareProjectFiles(user.id, { ...parsed, audio: null })
    const data = serializeProject(project)

    const row = await withUniqueProjectName({ userId: user.id, kind: 'template', name: project.name }, () =>
      queryOne<ProjectListRow>(
        withFileRefs(
          `INSERT INTO projects (
           id, user_id, name, saved_at, data, kind, source_template_id,
           published, catalog_description, catalog_category, catalog_tags,
           catalog_badge, catalog_author, catalog_gradient, name_slug
         )
         VALUES ($1, $2, $3, $4, $5, 'template', $6, $7, $8, $9, $10, $11, $12, $13, $14)
         RETURNING ${PROJECT_LIST_COLUMNS}`,
          'project_id',
          '$15',
        ),
        [
          randomUUID(),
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
          projectNameSlug(project.name),
          pathnames,
        ],
      ),
    )
    after(() => sweepUserFiles(user.id))

    return NextResponse.json({ template: rowToMeta(row!) })
  } catch (err) {
    return handleApiError(err)
  }
}
