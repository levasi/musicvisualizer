import sharp from 'sharp'
import { ApiError } from '@/lib/server/api-error'
import { queryOne } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import { deserializeProject } from '@/lib/server/projects'

const PREVIEW_MAX_WIDTH = 960

/** Most recently used card previews (Map keeps insertion order; oldest is evicted first). */
const PREVIEW_CACHE_LIMIT = 100
const previewCache = new Map<string, Buffer>()

type RouteContext = { params: Promise<{ id: string; file: string }> }

/** Serves one embedded image/video of a published template as a binary file. */
export async function GET(request: Request, context: RouteContext) {
  try {
    const { id, file } = await context.params
    // `<assetId>.<ext>` is the stored file; `<assetId>.preview.webp` is a small card preview.
    const assetId = file.split('.')[0] ?? ''
    const wantsPreview = file.endsWith('.preview.webp')

    const row = await queryOne<{ data: string }>(
      `SELECT data FROM projects WHERE id = $1 AND kind = 'template' AND published = 1`,
      [id],
    )
    const asset = row ? deserializeProject(row.data).assets?.[assetId] : undefined
    if (!asset) throw new ApiError(404, 'Asset not found')

    // Files uploaded to Blob are served from there; only card previews are made here.
    if (asset.url && !wantsPreview) {
      return Response.redirect(asset.url, 308)
    }
    let body: Buffer = asset.url
      ? await fetchBlobFile(asset.url)
      : Buffer.from(asset.dataBase64 ?? '', 'base64')
    let mime = asset.mime || 'application/octet-stream'
    if (wantsPreview) {
      const preview = await cardPreview(`${id}/${assetId}`, body)
      // Fall back to the original when it can't (or shouldn't) be re-encoded.
      if (preview) {
        body = preview
        mime = 'image/webp'
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': mime,
      // Asset ids are new UUIDs on every save, so a URL never changes content.
      'Cache-Control': 'public, max-age=31536000, immutable',
      // Uploaded files are served from our own origin: never sniff them into HTML, and run
      // anything opened directly (e.g. an SVG with a <script>) in a sandbox.
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': 'sandbox',
      // Video needs byte ranges to play and seek (Safari won't play without them).
      'Accept-Ranges': 'bytes',
    }

    const range = parseRange(request.headers.get('range'), body.length)
    if (range === 'unsatisfiable') {
      return new Response(null, {
        status: 416,
        headers: { ...headers, 'Content-Range': `bytes */${body.length}` },
      })
    }
    if (range) {
      return new Response(new Uint8Array(body.subarray(range.start, range.end + 1)), {
        status: 206,
        headers: {
          ...headers,
          'Content-Range': `bytes ${range.start}-${range.end}/${body.length}`,
          'Content-Length': String(range.end - range.start + 1),
        },
      })
    }

    return new Response(new Uint8Array(body), {
      headers: { ...headers, 'Content-Length': String(body.length) },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

async function fetchBlobFile(url: string): Promise<Buffer> {
  const res = await fetch(url)
  if (!res.ok) throw new ApiError(404, 'Asset not found')
  return Buffer.from(await res.arrayBuffer())
}

/** Shrunk WebP for template cards, or null to serve the original (animated or undecodable). */
async function cardPreview(key: string, original: Buffer): Promise<Buffer | null> {
  const cached = previewCache.get(key)
  if (cached) {
    // Re-insert to mark as most recently used.
    previewCache.delete(key)
    previewCache.set(key, cached)
    return cached
  }
  try {
    const image = sharp(original)
    // Re-encoding keeps only the first frame of an animated image.
    if (((await image.metadata()).pages ?? 1) > 1) return null
    const preview = await image
      .rotate() // apply EXIF orientation; WebP output drops the tag
      .resize({ width: PREVIEW_MAX_WIDTH, height: PREVIEW_MAX_WIDTH, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()
    previewCache.set(key, preview)
    if (previewCache.size > PREVIEW_CACHE_LIMIT) {
      previewCache.delete(previewCache.keys().next().value!)
    }
    return preview
  } catch {
    return null
  }
}

/** A single `bytes=` range (the form browsers send for media), clamped to the body. */
function parseRange(
  header: string | null,
  size: number,
): { start: number; end: number } | 'unsatisfiable' | null {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/)
  if (!match) return null
  const [, startText = '', endText = ''] = match
  if (!startText && !endText) return null

  let start: number
  let end: number
  if (!startText) {
    // Suffix range: the last N bytes.
    start = Math.max(0, size - Number(endText))
    end = size - 1
  } else {
    start = Number(startText)
    end = endText ? Math.min(Number(endText), size - 1) : size - 1
  }
  if (start >= size || start > end) return 'unsatisfiable'
  return { start, end }
}
