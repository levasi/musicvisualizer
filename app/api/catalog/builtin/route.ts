import { NextResponse } from 'next/server'
import { listBuiltinTemplatesForGallery } from '@/lib/server/builtinTemplateOverrides'
import { handleApiError } from '@/lib/server/handler'
import { listHiddenBuiltinTemplateIds } from '@/lib/server/hiddenBuiltinTemplates'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const [hidden, templates] = await Promise.all([
      Promise.resolve(listHiddenBuiltinTemplateIds()),
      listBuiltinTemplatesForGallery(),
    ])
    return NextResponse.json({ hidden, templates })
  } catch (err) {
    return handleApiError(err)
  }
}
