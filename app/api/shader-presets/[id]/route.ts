import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { handleApiError } from '@/lib/server/handler'
import {
  deleteShaderPreset,
  getShaderPreset,
  parseShaderPresetPayload,
  updateShaderPreset,
} from '@/lib/server/shaderPresets'
import { requireUser } from '@/lib/server/session'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireUser()
    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Shader preset id is required')

    const preset = await getShaderPreset(id)
    if (!preset) throw new ApiError(404, 'Shader preset not found')

    return NextResponse.json({ preset })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can update shader presets')
    }

    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Shader preset id is required')

    const body = await request.json()
    const { name, data } = parseShaderPresetPayload(body)
    const preset = await updateShaderPreset(id, name, data)

    return NextResponse.json({ preset })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can delete shader presets')
    }

    const { id } = await context.params
    if (!id) throw new ApiError(400, 'Shader preset id is required')

    await deleteShaderPreset(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
