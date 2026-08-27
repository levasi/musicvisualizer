import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/server/handler'
import { isAppAdmin } from '@/lib/server/admin'
import { isGoogleAuthConfigured } from '@/lib/server/google-oauth'
import { getCurrentUser, requireUser } from '@/lib/server/session'
import { getDatabase } from '@/lib/server/database'
import { parseAccountThemeIdFromBody } from '@/lib/server/validation'

export const dynamic = 'force-dynamic'

function withAdmin(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>) {
  return {
    ...user,
    isAdmin: isAppAdmin(user.email),
  }
}

export async function GET() {
  try {
    const user = await getCurrentUser()
    return NextResponse.json(
      {
        user: user ? withAdmin(user) : null,
        googleAuthConfigured: isGoogleAuthConfigured(),
      },
      {
        headers: {
          'Cache-Control': 'private, no-store, must-revalidate',
        },
      },
    )
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser()
    const body = (await request.json()) as { theme?: unknown }
    const theme = parseAccountThemeIdFromBody(body.theme)

    getDatabase().prepare('UPDATE users SET theme = ? WHERE id = ?').run(theme, user.id)

    const nextUser = { ...user, theme }
    return NextResponse.json(
      { user: withAdmin(nextUser) },
      {
        headers: {
          'Cache-Control': 'private, no-store, must-revalidate',
        },
      },
    )
  } catch (err) {
    return handleApiError(err)
  }
}
