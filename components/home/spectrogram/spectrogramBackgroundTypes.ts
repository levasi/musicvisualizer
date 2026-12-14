/** Field transform for the hero spectrogram. Rotations are in degrees. */
export interface SpectrogramParams {
  positionX: number
  positionY: number
  positionZ: number
  rotationX: number
  rotationY: number
  rotationZ: number
  /** Camera distance multiplier: 1 = default framing (furthest out), smaller = closer. */
  zoom: number
}

export const DEFAULT_SPECTROGRAM_PARAMS: SpectrogramParams = {
  positionX: 5,
  positionY: -1.2,
  positionZ: -2,
  rotationX: 0,
  rotationY: -14,
  rotationZ: 0,
  zoom: 1,
}

/** Wheel zoom range (camera distance multiplier); 1 = default framing, the furthest out. */
export const MIN_ZOOM = 0.3
export const MAX_ZOOM = 1

export const SPECTROGRAM_PARAM_KEYS = Object.keys(
  DEFAULT_SPECTROGRAM_PARAMS,
) as (keyof SpectrogramParams)[]

export interface SpectrogramBackgroundHandle {
  setParams: (params: Partial<SpectrogramParams>) => void
}

export function normalizeSpectrogramParams(source?: Record<string, unknown> | null): SpectrogramParams {
  const input = source ?? {}
  const params = { ...DEFAULT_SPECTROGRAM_PARAMS }
  for (const key of SPECTROGRAM_PARAM_KEYS) {
    const value = input[key]
    if (typeof value === 'number' && Number.isFinite(value)) params[key] = value
  }
  return params
}
