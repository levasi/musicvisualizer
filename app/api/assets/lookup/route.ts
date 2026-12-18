import { BlobNotFoundError, head } from '@vercel/blob'
import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { handleApiError } from '@/lib/server/handler'
import { requireUser } from '@/lib/server/session'
import { isContentName, userAssetPrefix } from '@/lib/server/projectAssetBlobs'

const MAX_FILES = 100

/**
 * Tells the client whether saves should upload files to Blob (`enabled`), the folder to upload
 * into (`prefix`), and which of the given `<sha256>.<ext>` files are already there (`urls`, by
 * name), so unchanged files are never uploaded twice.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser()
    const token = process.env.BLOB_READ_WRITE_TOKEN
    if (!token) {
      // Local dev: projects keep their files inline in the database.
      return NextResponse.json({ enabled: false, prefix: '', urls: {} })
    }

    const body = (await request.json()) as { names?: unknown }
    const names = Array.isArray(body?.names) ? body.names : []
    if (names.length > MAX_FILES) throw new ApiError(400, 'Too many files')
    if (!names.every((name): name is string => typeof name === 'string' && isContentName(name))) {
      throw new ApiError(400, 'Invalid file name')
    }

    const prefix = userAssetPrefix(user.id)
    const found = await Promise.all(
      names.map(async (name) => {
        try {
          return [name, (await head(`${prefix}${name}`, { token })).url] as const
        } catch (err) {
          if (err instanceof BlobNotFoundError) return null
          throw err
        }
      }),
    )

    return NextResponse.json({
      enabled: true,
      prefix,
      urls: Object.fromEntries(found.filter((entry) => entry !== null)),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
