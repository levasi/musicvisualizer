/** Isolated Hz window for kick detection: center ± half-width. */
export interface KickIsolatedBand {
  centerHz: number
  halfWidthHz: number
  lowHz: number
  highHz: number
}

const CENTER_DEFAULT = 60
const HALF_WIDTH_DEFAULT = 25

const KICK_CENTER_MIN_HZ = 35
const KICK_CENTER_MAX_HZ = 500

/**
 * Kick listens only inside [center − halfWidth, center + halfWidth].
 * halfWidth is the ± Hz threshold from the slider.
 */
export function resolveKickIsolatedBand(
  centerHz: number,
  halfWidthHz: number,
): KickIsolatedBand {
  const centerRaw = Number(centerHz)
  const halfRaw = Number(halfWidthHz)
  const center = Math.max(
    KICK_CENTER_MIN_HZ,
    Math.min(KICK_CENTER_MAX_HZ, Number.isFinite(centerRaw) ? centerRaw : CENTER_DEFAULT),
  )
  const halfWidth = Math.max(5, Math.min(50, Number.isFinite(halfRaw) ? halfRaw : HALF_WIDTH_DEFAULT))
  return {
    centerHz: center,
    halfWidthHz: halfWidth,
    lowHz: Math.max(20, Math.round(center - halfWidth)),
    highHz: Math.min(16_000, Math.round(center + halfWidth)),
  }
}
