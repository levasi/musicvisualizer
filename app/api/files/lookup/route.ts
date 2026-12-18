import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { handleApiError } from '@/lib/server/handler'
import { requireUser } from '@/lib/server/session'
import { findUserFiles } from '@/lib/server/files/files'
import { getFileStore } from '@/lib/server/files/fileStore'
import { SHA256_HEX, userStagingPrefix } from '@/features/project/fileUrls'

const MAX_FILES = 100

/**
 * Which of these files (by SHA-256 of their bytes) the user already stored, so the browser only
 * uploads new ones; and how to upload (`blob`: straight to the Blob store, `local`: to this app).
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser()
    const body = (await request.json()) as { hashes?: unknown }
    const hashes = Array.isArray(body?.hashes) ? body.hashes : []
    if (hashes.length > MAX_FILES) throw new ApiError(400, 'Too many files')
    if (!hashes.every((hash): hash is string => typeof hash === 'string' && SHA256_HEX.test(hash))) {
      throw new ApiError(400, 'Invalid file checksum')
    }
    return NextResponse.json({
      upload: getFileStore().kind,
      stagingPrefix: userStagingPrefix(user.id),
      files: await findUserFiles(user.id, [...new Set(hashes)]),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
