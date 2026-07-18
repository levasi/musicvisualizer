import { put } from '@vercel/blob'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { handleApiError } from '@/lib/server/handler'
import { requireUser } from '@/lib/server/session'

const MAX_BYTES = 40 * 1024 * 1024
const ALLOWED_EXT = new Set(['.glb', '.gltf'])

function extensionOf(name: string): string {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : ''
}

export async function POST(request: Request) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can upload 3D models')
    }

    const form = await request.formData()
    const file = form.get('file')
    if (!(file instanceof File)) {
      throw new ApiError(400, 'Missing model file')
    }

    const ext = extensionOf(file.name)
    if (!ALLOWED_EXT.has(ext)) {
      throw new ApiError(400, 'Only .glb and .gltf models are supported')
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      throw new ApiError(400, 'Model must be between 1 byte and 40MB')
    }

    const bytes = Buffer.from(await file.arrayBuffer())
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120)
    const pathname = `object3d-models/${Date.now()}-${safeName}`

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(pathname, bytes, {
        access: 'public',
        contentType: file.type || (ext === '.glb' ? 'model/gltf-binary' : 'model/gltf+json'),
        token: process.env.BLOB_READ_WRITE_TOKEN,
      })
      return NextResponse.json({
        url: blob.url,
        fileName: file.name,
        storage: 'blob',
      })
    }

    // Local/dev fallback when Blob token is not configured.
    const dir = join(process.cwd(), 'public', 'uploads', 'object3d-models')
    await mkdir(dir, { recursive: true })
    const localName = `${Date.now()}-${safeName}`
    await writeFile(join(dir, localName), bytes)
    return NextResponse.json({
      url: `/uploads/object3d-models/${localName}`,
      fileName: file.name,
      storage: 'local',
    })
  } catch (err) {
    return handleApiError(err)
  }
}
