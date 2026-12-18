import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { handleApiError } from '@/lib/server/handler'
import { requireUser } from '@/lib/server/session'
import { getFileStore } from '@/lib/server/files/fileStore'
import { FILE_EXTENSION, SHA256_HEX, isStagingPathname, stagingPathname } from '@/features/project/fileUrls'

/** Same ceiling as an embedded audio track. */
const MAX_FILE_BYTES = 100 * 1024 * 1024

/**
 * Production: issues tokens so the browser uploads straight to the private Blob store, into the
 * user's staging folder (keeps saves under Vercel's 4.5 MB request limit). The upload is then
 * committed with POST /api/files/commit.
 */
export async function POST(request: Request) {
  try {
    if (getFileStore().kind !== 'blob') throw new ApiError(400, 'Upload with PUT on this server')
    const body = (await request.json()) as HandleUploadBody
    const result = await handleUpload({
      request,
      body,
      token: process.env.FILES_READ_WRITE_TOKEN,
      onBeforeGenerateToken: async (pathname) => {
        const user = await requireUser()
        if (!isStagingPathname(pathname, user.id)) throw new ApiError(400, 'Invalid upload path')
        return {
          allowedContentTypes: ['image/*', 'video/*', 'audio/*'],
          maximumSizeInBytes: MAX_FILE_BYTES,
          addRandomSuffix: false,
          allowOverwrite: true,
        }
      },
    })
    return NextResponse.json(result)
  } catch (err) {
    return handleApiError(err)
  }
}

/** Local dev: the browser sends the file here (`?hash=<sha256>&ext=<ext>`), into data/files. */
export async function PUT(request: Request) {
  try {
    const user = await requireUser()
    const store = getFileStore()
    if (store.kind !== 'local') throw new ApiError(400, 'Upload to Blob on this server')
    const params = new URL(request.url).searchParams
    const hash = params.get('hash') ?? ''
    const ext = params.get('ext') ?? ''
    if (!SHA256_HEX.test(hash) || !FILE_EXTENSION.test(ext)) throw new ApiError(400, 'Invalid upload')
    const body = Buffer.from(await request.arrayBuffer())
    if (body.length > MAX_FILE_BYTES) throw new ApiError(413, 'File is too large (max 100 MB)')
    await store.write(stagingPathname(user.id, hash, ext), body, '')
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
