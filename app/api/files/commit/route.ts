import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { handleApiError } from '@/lib/server/handler'
import { requireUser } from '@/lib/server/session'
import { commitUpload } from '@/lib/server/files/files'
import { FILE_EXTENSION, SHA256_HEX } from '@/features/project/fileUrls'

/** Images are converted to WebP here; allow for large photos. */
export const maxDuration = 60

/** Store a finished upload (converting images to WebP once) and return its URL. */
export async function POST(request: Request) {
  try {
    const user = await requireUser()
    const body = (await request.json()) as Record<string, unknown>
    const { hash, ext, mime, size } = body ?? {}
    if (
      typeof hash !== 'string' || !SHA256_HEX.test(hash)
      || typeof ext !== 'string' || !FILE_EXTENSION.test(ext)
      || typeof mime !== 'string' || mime.length > 100
      || typeof size !== 'number' || !Number.isFinite(size) || size < 0
    ) {
      throw new ApiError(400, 'Invalid upload')
    }
    return NextResponse.json(await commitUpload(user.id, { hash, ext, mime, size }))
  } catch (err) {
    return handleApiError(err)
  }
}
