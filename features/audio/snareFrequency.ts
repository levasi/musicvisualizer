import type { KickIsolatedBand } from '~/features/audio/kickFrequency'

const CENTER_DEFAULT = 220
const HALF_WIDTH_DEFAULT = 100

const SNARE_CENTER_MIN_HZ = 80
const SNARE_CENTER_MAX_HZ = 6000
const SNARE_HALF_WIDTH_MIN_HZ = 5
const SNARE_HALF_WIDTH_MAX_HZ = 300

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
