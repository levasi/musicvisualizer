import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/server/handler'
import { clearSessionCookie } from '@/lib/server/session'

export async function POST() {
  try {
    await clearSessionCookie()
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err)
  }
}
