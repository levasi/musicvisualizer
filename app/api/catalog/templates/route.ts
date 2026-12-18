import { NextResponse } from 'next/server'
import { queryRows } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import {
  CATALOG_TEMPLATE_SELECT,
  rowToCatalogMeta,
  type CatalogTemplateRow,
} from '@/lib/server/catalog'
import { deserializeProject } from '@/lib/server/projects'
import { assetExtension, linkSettingsAssets } from '@/features/project/projectAssets'
import { filePreviewUrl } from '@/features/project/fileUrls'

const isRasterImage = (mime?: string) => /^image\/(jpeg|png|webp|avif)$/.test(mime ?? '')

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const rows = await queryRows<CatalogTemplateRow>(
      `SELECT ${CATALOG_TEMPLATE_SELECT}
       FROM projects
       WHERE kind = 'template' AND published = 1
       ORDER BY saved_at DESC`,
    )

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
          (assetId, asset) => {
            // Stored files: their own URL (anyone may read a published template's files).
            if (asset.url) return isRasterImage(asset.mime) ? filePreviewUrl(asset.url) : asset.url
            return `/api/catalog/templates/${row.id}/assets/${assetId}.${isRasterImage(asset.mime) ? 'preview.webp' : assetExtension(asset)}`
          },
        ),
      }
    })

    return NextResponse.json({ templates })
  } catch (err) {
    return handleApiError(err)
  }
}
