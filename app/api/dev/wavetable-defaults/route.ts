import { NextResponse } from 'next/server'
import {
  normalizeWavetableParams,
  type HeroBackgroundMode,
} from '@/components/home/wavetableBackgroundTypes'
import { saveWavetableDefaultsToSource } from '@/lib/server/save-wavetable-defaults'

function isHeroBackgroundMode(value: unknown): value is HeroBackgroundMode {
  return value === 'wavetable' || value === 'musical-notes'
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json(
      { error: 'Saving code defaults is only available in development.' },
      { status: 403 },
    )
  }

  try {
    const body = (await request.json()) as {
      params?: unknown
      backgroundMode?: unknown
    }

    const params = normalizeWavetableParams(
      body.params && typeof body.params === 'object'
        ? (body.params as Record<string, unknown>)
        : null,
    )

    const backgroundMode = isHeroBackgroundMode(body.backgroundMode)
      ? body.backgroundMode
      : 'wavetable'

    saveWavetableDefaultsToSource(params, backgroundMode)

    return NextResponse.json({
      ok: true,
      file: 'components/home/wavetableBackgroundTypes.ts',
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save defaults'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
