import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { handleApiError } from '@/lib/server/handler'
import {
  loadBuiltinTemplateDefinition,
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

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!id || !isValidBuiltinTemplateId(id)) {
      throw new ApiError(400, 'Template id is required')
    }
    if (!isValidTemplateId(id)) {
      throw new ApiError(404, 'Template not found')
    }

    const definition = await loadBuiltinTemplateDefinition(id)
    return NextResponse.json({ definition })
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

    saveBuiltinTemplateOverride(definition)
    return NextResponse.json({ ok: true, template: definition })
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

    hideBuiltinTemplate(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
