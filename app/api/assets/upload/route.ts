import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { handleApiError } from '@/lib/server/handler'
import { requireUser } from '@/lib/server/session'
import { isUserAssetPathname } from '@/lib/server/projectAssetBlobs'

/** Same ceiling as an embedded audio track. */
const MAX_FILE_BYTES = 100 * 1024 * 1024

/**
 * Issues tokens so the browser uploads project images, video and audio straight to Vercel Blob,
 * keeping project saves under Vercel's 4.5 MB request limit.
 */
export async function POST(request: Request) {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new ApiError(501, 'File uploads are not configured on this server')
    }
    const body = (await request.json()) as HandleUploadBody
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname) => {
        const user = await requireUser()
        // Only `project-assets/<own user id>/<sha256>.<ext>`.
        if (!isUserAssetPathname(pathname, user.id)) {
          throw new ApiError(400, 'Invalid upload path')
        }
        return {
          allowedContentTypes: ['image/*', 'video/*', 'audio/*', 'application/octet-stream'],
          maximumSizeInBytes: MAX_FILE_BYTES,
          addRandomSuffix: false,
          // Only the owner can write to their folder, and names are content hashes.
          allowOverwrite: true,
          cacheControlMaxAge: 60 * 60 * 24 * 365,
        }
      },
    })
    return NextResponse.json(result)
  } catch (err) {
    return handleApiError(err)
  }
}
