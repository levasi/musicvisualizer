import { optimizeProjectImages } from '@/lib/server/optimizeImages'
import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { parseCatalogPayload } from '@/lib/server/catalog'
import { getDatabase } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  parseProjectPayload,
  parseSaveOptions,
  rowToMeta,
  serializeProject,
} from '@/lib/server/projects'
import { requireUser } from '@/lib/server/session'

export async function GET() {
  try {
    const user = await requireUser()
    const rows = getDatabase()
      .prepare(
        `SELECT id, name, saved_at, kind, source_template_id
         FROM projects
         WHERE user_id = ? AND kind = 'template'
         ORDER BY saved_at DESC`,
      )
      .all(user.id) as {
      id: string
      name: string
      saved_at: string
      kind: string
      source_template_id: string | null
    }[]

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

    getDatabase()
      .prepare(
        `INSERT INTO projects (
           id, user_id, name, saved_at, data, kind, source_template_id,
           published, catalog_description, catalog_category, catalog_tags,
           catalog_badge, catalog_author, catalog_gradient
         )
         VALUES (?, ?, ?, ?, ?, 'template', ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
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
      )

    const row = getDatabase()
      .prepare(`SELECT id, name, saved_at, kind, source_template_id FROM projects WHERE id = ?`)
      .get(id) as {
      id: string
      name: string
      saved_at: string
      kind: string
      source_template_id: string | null
    }

    return NextResponse.json({ template: rowToMeta(row) })
  } catch (err) {
    return handleApiError(err)
  }
}
