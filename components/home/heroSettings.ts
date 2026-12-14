import {
  DEFAULT_HERO_BACKGROUND_MODE,
  DEFAULT_WAVETABLE_PARAMS,
  normalizeWavetableParams,
  type HeroBackgroundMode,
  type WavetableParams,
} from '@/components/home/wavetable/wavetableBackgroundTypes'
import {
  DEFAULT_SPECTROGRAM_PARAMS,
  normalizeSpectrogramParams,
  type SpectrogramParams,
} from '@/components/home/spectrogram/spectrogramBackgroundTypes'

/** The homepage hero configuration that the admin publishes for every visitor. */
export interface HeroSettings {
  backgroundMode: HeroBackgroundMode
  wavetable: WavetableParams
  spectrogram: SpectrogramParams
}

export const HERO_SETTINGS_API = '/api/hero-settings'

/** Code defaults, used until the admin saves a configuration. */
export const DEFAULT_HERO_SETTINGS: HeroSettings = {
  backgroundMode: DEFAULT_HERO_BACKGROUND_MODE,
  wavetable: DEFAULT_WAVETABLE_PARAMS,
  spectrogram: DEFAULT_SPECTROGRAM_PARAMS,
}

export function isHeroBackgroundMode(value: unknown): value is HeroBackgroundMode {
  return value === 'spectrogram' || value === 'wavetable' || value === 'musical-notes'
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

/** Accepts anything (request body, stored JSON) and fills gaps with code defaults. */
export function normalizeHeroSettings(raw: unknown): HeroSettings {
  const input = asRecord(raw) ?? {}
  return {
    backgroundMode: isHeroBackgroundMode(input.backgroundMode)
      ? input.backgroundMode
      : DEFAULT_HERO_SETTINGS.backgroundMode,
    wavetable: normalizeWavetableParams(asRecord(input.wavetable) as Partial<WavetableParams> | null),
    spectrogram: normalizeSpectrogramParams(asRecord(input.spectrogram)),
  }
}
