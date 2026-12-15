import { NextResponse } from 'next/server'
import { getDatabase } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  CATALOG_TEMPLATE_SELECT,
  rowToCatalogMeta,
  type CatalogTemplateRow,
} from '@/lib/server/catalog'
import { deserializeProject } from '@/lib/server/projects'
import { assetExtension, linkSettingsAssets } from '@/features/project/projectAssets'

const isRasterImage = (mime?: string) => /^image\/(jpeg|png|webp|avif)$/.test(mime ?? '')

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
      // Serve embedded images as cacheable files instead of base64 in the JSON.
      return {
        ...meta,
        preset: project.preset,
        settings: linkSettingsAssets(
          project.settings,
          project.assets ?? {},
          // Raster images get a small WebP preview; other files (video, SVG, GIF) are served as-is.
          (assetId, asset) =>
            `/api/catalog/templates/${row.id}/assets/${assetId}.${isRasterImage(asset.mime) ? 'preview.webp' : assetExtension(asset)}`,
        ),
      }
    })

    return NextResponse.json({ templates })
  } catch (err) {
    return handleApiError(err)
  }
}
