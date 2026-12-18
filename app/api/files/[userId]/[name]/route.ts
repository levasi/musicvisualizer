import { ApiError } from '@/lib/server/api-error'
import { handleApiError } from '@/lib/server/handler'
import { getCurrentUser } from '@/lib/server/session'
import { canReadFile } from '@/lib/server/files/files'
import { getFileStore } from '@/lib/server/files/fileStore'
import { servedPathname } from '@/features/project/fileUrls'

type RouteContext = { params: Promise<{ userId: string; name: string }> }

/**
 * Serves a stored project file (`<sha256>.<ext>`, or `<sha256>.preview.webp` for a card-sized
 * image) to its owner, or to anyone when a published or built-in template uses it. Byte ranges
 * are passed through so video and audio can seek.
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const { userId, name } = await context.params
    const served = servedPathname(userId, name)
    if (!served) throw new ApiError(404, 'File not found')

    const user = await getCurrentUser()
    if (!(await canReadFile(served.main, user?.id ?? null))) {
      throw new ApiError(404, 'File not found')
    }

    const store = getFileStore()
    const range = request.headers.get('range')
    let file = await store.read(served.pathname, range)
    // Small images have no separate preview: serve the image itself.
    if (file === null && served.pathname !== served.main) file = await store.read(served.main, range)
    if (file === null) throw new ApiError(404, 'File not found')

    const headers: Record<string, string> = {
      // Names are content hashes: a URL never changes content. `private` because access depends
      // on who asks (and a template can be unpublished).
      'Cache-Control': 'private, max-age=31536000, immutable',
      'Accept-Ranges': 'bytes',
      // Never sniff a file into HTML, and sandbox anything opened directly (e.g. an SVG script).
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': 'sandbox',
    }
    if (file === 'unsatisfiable') {
      return new Response(null, { status: 416, headers })
    }
    return new Response(file.body, { status: file.status, headers: { ...file.headers, ...headers } })
  } catch (err) {
    return handleApiError(err)
  }
}
