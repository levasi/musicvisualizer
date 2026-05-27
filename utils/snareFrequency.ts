import type { KickIsolatedBand } from '~/utils/kickFrequency'

const CENTER_DEFAULT = 220
const HALF_WIDTH_DEFAULT = 100

export const SNARE_CENTER_MIN_HZ = 80
export const SNARE_CENTER_MAX_HZ = 6000
export const SNARE_HALF_WIDTH_MIN_HZ = 5
export const SNARE_HALF_WIDTH_MAX_HZ = 300

/** Snare listens only inside [center − halfWidth, center + halfWidth]. */
export function resolveSnareIsolatedBand(
  centerHz: number,
  halfWidthHz: number,
): KickIsolatedBand {
  const centerRaw = Number(centerHz)
  const halfRaw = Number(halfWidthHz)
  const center = Math.max(
    SNARE_CENTER_MIN_HZ,
    Math.min(SNARE_CENTER_MAX_HZ, Number.isFinite(centerRaw) ? centerRaw : CENTER_DEFAULT),
  )
  const halfWidth = Math.max(
    SNARE_HALF_WIDTH_MIN_HZ,
    Math.min(SNARE_HALF_WIDTH_MAX_HZ, Number.isFinite(halfRaw) ? halfRaw : HALF_WIDTH_DEFAULT),
  )
  return {
    centerHz: center,
    halfWidthHz: halfWidth,
    lowHz: Math.max(20, Math.round(center - halfWidth)),
    highHz: Math.min(16_000, Math.round(center + halfWidth)),
  }
}

export function defaultSnareFrequencyHz() {
  return CENTER_DEFAULT
}

export function defaultSnareBandHalfWidthHz() {
  return HALF_WIDTH_DEFAULT
}

export function formatSnareBandLabel(centerHz: number, halfWidthHz: number) {
  return `Snare ${Math.round(centerHz)} ±${Math.round(halfWidthHz)} Hz`
}
