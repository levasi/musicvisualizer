import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/server/handler'
import { isAppAdmin } from '@/lib/server/admin'
import { isGoogleAuthConfigured } from '@/lib/server/google-oauth'
import { getCurrentUser } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const user = await getCurrentUser()
    return NextResponse.json(
      {
        user: user
          ? {
              ...user,
              isAdmin: isAppAdmin(user.email),
            }
          : null,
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
