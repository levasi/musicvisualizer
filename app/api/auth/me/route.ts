import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/server/handler'
import { getCurrentUser } from '@/lib/server/session'

export async function GET() {
  try {
    const user = await getCurrentUser()
    return NextResponse.json({ user })
  } catch (err) {
    return handleApiError(err)
  }
}
