import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { handleApiError } from '@/lib/server/handler'
import { createShaderPreset, listShaderPresets, parseShaderPresetPayload } from '@/lib/server/shaderPresets'
import { requireUser } from '@/lib/server/session'

export async function GET() {
  try {
    // Public read — templates on the homepage need shader presets to preview.
    return NextResponse.json({ presets: await listShaderPresets() })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can create shader presets')
    }

    const body = await request.json()
    const { name, data } = parseShaderPresetPayload(body)
    const preset = await createShaderPreset(name, data, user.email)

    return NextResponse.json({ preset })
  } catch (err) {
    return handleApiError(err)
  }
}
