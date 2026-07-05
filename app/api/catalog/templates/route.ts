import { NextResponse } from 'next/server'
import { getDatabase } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  CATALOG_TEMPLATE_SELECT,
  catalogMetaWithSettings,
  rowToCatalogMeta,
  type CatalogTemplateRow,
} from '@/lib/server/catalog'
import { deserializeProject } from '@/lib/server/projects'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const rows = getDatabase()
      .prepare(
        `SELECT ${CATALOG_TEMPLATE_SELECT}
         FROM projects
         WHERE kind = 'template' AND published = 1
         ORDER BY saved_at DESC`,
      )
      .all() as CatalogTemplateRow[]

    const templates = rows.map((row) => {
      const meta = rowToCatalogMeta(row)
      const project = deserializeProject(row.data)
      return catalogMetaWithSettings(meta, project)
    })

    return NextResponse.json({ templates })
  } catch (err) {
    return handleApiError(err)
  }
}
