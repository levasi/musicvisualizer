import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isAppAdmin } from '@/lib/server/admin'
import { handleApiError } from '@/lib/server/handler'
import { readHeroSettings, writeHeroSettings } from '@/lib/server/heroSettings'
import { requireUser } from '@/lib/server/session'
import { normalizeHeroSettings } from '@/components/home/heroSettings'

export const dynamic = 'force-dynamic'

/**
 * Public: the hero config every visitor sees (null until the admin saves one).
 * `?fresh=1` skips the CDN cache; the admin panel uses it so it never starts from (and then
 * republishes) a stale copy.
 */
export async function GET(request: Request) {
  try {
    const fresh = new URL(request.url).searchParams.has('fresh')
    const settings = await readHeroSettings()
    return NextResponse.json(
      { settings },
      {
        headers: {
          'Cache-Control': fresh
            ? 'private, no-store'
            : // Short CDN cache: the homepage reads this on every visit.
              'public, s-maxage=30, stale-while-revalidate=300',
        },
      },
    )
  } catch (err) {
    return handleApiError(err)
  }
}

/** Admin only: publish the current hero config as the default for everyone. */
export async function PUT(request: Request) {
  try {
    const user = await requireUser()
    if (!isAppAdmin(user.email)) {
      throw new ApiError(403, 'Only admins can change the homepage hero')
    }

    const settings = normalizeHeroSettings(await request.json())
    await writeHeroSettings(settings)

    return NextResponse.json({ settings })
  } catch (err) {
    return handleApiError(err)
  }
}
