import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { handleApiError } from '@/lib/server/handler'
import {
  createObject3DTemplate,
  listObject3DTemplates,
  parseObject3DTemplatePayload,
} from '@/lib/server/object3dTemplates'
import { requireUser } from '@/lib/server/session'

export async function GET() {
  try {
    return NextResponse.json({ templates: await listObject3DTemplates() })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can create 3D templates')
    }

    const body = await request.json()
    const { name, data } = parseObject3DTemplatePayload(body)
    const template = await createObject3DTemplate(name, data, user.email)

    return NextResponse.json({ template })
  } catch (err) {
    return handleApiError(err)
  }
}
