import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { handleApiError } from '@/lib/server/handler'
import { optimizeProjectImages } from '@/lib/server/optimizeImages'
import {
  loadBuiltinTemplateDefinition,
  loadBuiltinTemplateOverride,
  saveBuiltinTemplateOverride,
} from '@/lib/server/builtinTemplateOverrides'
import {
  hideBuiltinTemplate,
  isValidBuiltinTemplateId,
} from '@/lib/server/hiddenBuiltinTemplates'
import { isValidTemplateId } from '@/features/templates/templates'
import { validateTemplateDefinition } from '@/features/templates/validateTemplate'
import { requireUser } from '@/lib/server/session'

type RouteContext = { params: Promise<{ id: string }> }

export const dynamic = 'force-dynamic'

/**
 * GET returns the template as served (saved edit, else bundled JSON).
 * With ?override=1 it returns `{ definition: null }` when there is no saved edit, so the editor
 * can keep using its bundled copy without downloading the template again.
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!id || !isValidBuiltinTemplateId(id)) {
      throw new ApiError(400, 'Template id is required')
    }
    if (!isValidTemplateId(id)) {
      throw new ApiError(404, 'Template not found')
    }

    const overrideOnly = new URL(request.url).searchParams.get('override') === '1'
    const definition = overrideOnly
      ? await loadBuiltinTemplateOverride(id)
      : await loadBuiltinTemplateDefinition(id)
    return NextResponse.json({ definition }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can update built-in templates')
    }

    const { id } = await context.params
    if (!id || !isValidBuiltinTemplateId(id)) {
      throw new ApiError(400, 'Template id is required')
    }
    if (!isValidTemplateId(id)) {
      throw new ApiError(404, 'Template not found')
    }

    const body = await request.json()
    const definition = validateTemplateDefinition(body)
    if (definition.id !== id) {
      throw new ApiError(400, 'Template id mismatch')
    }

    const optimized = { ...definition, project: await optimizeProjectImages(definition.project) }
    const storage = await saveBuiltinTemplateOverride(optimized)
    return NextResponse.json({ ok: true, storage, template: optimized })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can hide built-in templates')
    }

    const { id } = await context.params
    if (!id || !isValidBuiltinTemplateId(id)) {
      throw new ApiError(400, 'Template id is required')
    }
    if (!isValidTemplateId(id)) {
      throw new ApiError(404, 'Template not found')
    }

    await hideBuiltinTemplate(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
