import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { getDatabase } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  CATALOG_TEMPLATE_SELECT,
  rowToCatalogMeta,
  type CatalogTemplateRow,
} from '@/lib/server/catalog'
import { deserializeProject } from '@/lib/server/projects'
import { assetExtension, linkSettingsAssets } from '@/features/project/projectAssets'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Template id is required')

    const row = getDatabase()
      .prepare(
        `SELECT ${CATALOG_TEMPLATE_SELECT}
         FROM projects
         WHERE id = ? AND kind = 'template' AND published = 1`,
      )
      .get(id) as CatalogTemplateRow | undefined

    if (!row) throw new ApiError(404, 'Template not found')

    const project = deserializeProject(row.data)
    return NextResponse.json({
      template: rowToCatalogMeta(row),
      // Link embedded files instead of inlining base64; saving re-embeds them from these URLs.
      project: {
        ...project,
        settings: linkSettingsAssets(
          project.settings,
          project.assets ?? {},
          (assetId, asset) => `/api/catalog/templates/${id}/assets/${assetId}.${assetExtension(asset)}`,
        ),
        assets: {},
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
