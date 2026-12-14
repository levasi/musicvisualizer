import { NextResponse } from 'next/server'
import {
  normalizeWavetableParams,
  type HeroBackgroundMode,
} from '@/components/home/wavetable/wavetableBackgroundTypes'
import { normalizeSpectrogramParams } from '@/components/home/spectrogram/spectrogramBackgroundTypes'
import {
  saveSpectrogramDefaultsToSource,
  saveWavetableDefaultsToSource,
} from '@/lib/server/save-wavetable-defaults'

function isHeroBackgroundMode(value: unknown): value is HeroBackgroundMode {
  return value === 'spectrogram' || value === 'wavetable' || value === 'musical-notes'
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
      spectrogramParams?: unknown
      backgroundMode?: unknown
    }

    const params = normalizeWavetableParams(
      body.params && typeof body.params === 'object'
        ? (body.params as Record<string, unknown>)
        : null,
    )

    const spectrogramParams = normalizeSpectrogramParams(
      body.spectrogramParams && typeof body.spectrogramParams === 'object'
        ? (body.spectrogramParams as Record<string, unknown>)
        : null,
    )

    const backgroundMode = isHeroBackgroundMode(body.backgroundMode)
      ? body.backgroundMode
      : 'spectrogram'

    saveWavetableDefaultsToSource(params, backgroundMode)
    saveSpectrogramDefaultsToSource(spectrogramParams)

    return NextResponse.json({
      ok: true,
      file: 'components/home/wavetable/wavetableBackgroundTypes.ts and components/home/spectrogram/spectrogramBackgroundTypes.ts',
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save defaults'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
