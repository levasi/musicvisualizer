import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { handleApiError } from '@/lib/server/handler'
import {
  deleteObject3DTemplate,
  getObject3DTemplate,
  parseObject3DTemplatePayload,
  updateObject3DTemplate,
} from '@/lib/server/object3dTemplates'
import { requireUser } from '@/lib/server/session'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!id) throw new ApiError(400, '3D template id is required')

    const template = await getObject3DTemplate(id)
    if (!template) throw new ApiError(404, '3D template not found')

    return NextResponse.json({ template })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can update 3D templates')
    }

    const { id } = await context.params
    if (!id) throw new ApiError(400, '3D template id is required')

    const body = await request.json()
    const { name, data } = parseObject3DTemplatePayload(body)
    const template = await updateObject3DTemplate(id, name, data)

    return NextResponse.json({ template })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can delete 3D templates')
    }

    const { id } = await context.params
    if (!id) throw new ApiError(400, '3D template id is required')

    await deleteObject3DTemplate(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
