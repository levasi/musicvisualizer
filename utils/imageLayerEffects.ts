import type { AudioReactiveState } from '~/types/visualizer'

export const IMAGE_GLITCH_MAX = 0.01

/** Normalized shader strength (0–1) from stored glitch amount (0–1%). */
export function mapGlitchShaderStrength(amount: number): number {
  if (amount <= 0) return 0
  return Math.min(1, amount / IMAGE_GLITCH_MAX)
}

/** Map slider glitch (0–1%) to live amount driven by transients, kick, and bass. */
export function computeAudioReactiveGlitchAmount(
  baseGlitch: number,
  audio: AudioReactiveState,
  projectIntensity = 1,
): number {
  const base = Math.max(0, Math.min(IMAGE_GLITCH_MAX, baseGlitch))
  if (base <= 0) return 0

  const mix = Math.max(0, projectIntensity * audio.intensity)
  const drive = Math.min(
    1,
    Math.max(
      audio.transient * 1.35,
      audio.kick * 1.75,
      audio.kickHit ? 1 : 0,
      audio.beatPulse * 0.65,
      audio.snare * 0.55,
      audio.envelopes.bass * 0.4,
    ),
  )

  return Math.min(IMAGE_GLITCH_MAX, base * drive * mix)
}
