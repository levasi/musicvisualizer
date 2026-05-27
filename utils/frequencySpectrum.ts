/** Log-spaced spectrum sampling and Hz ↔ canvas mapping for frequency graphs. */

export function hzToBin(hz: number, sampleRate: number, fftSize: number): number {
  return Math.min(
    Math.floor((fftSize / 2) - 1),
    Math.max(0, Math.floor((hz * fftSize) / sampleRate)),
  )
}

export function hzToLogX(
  hz: number,
  width: number,
  minHz = 20,
  maxHz = 16_000,
): number {
  const lo = Math.log10(minHz)
  const hi = Math.log10(maxHz)
  const v = Math.log10(Math.max(minHz, Math.min(maxHz, hz)))
  return ((v - lo) / (hi - lo)) * width
}

/** Map horizontal canvas position (CSS px) to frequency on a log scale. */
export function logXToHz(
  x: number,
  width: number,
  minHz = 20,
  maxHz = 16_000,
): number {
  if (width <= 0) return minHz
  const lo = Math.log10(minHz)
  const hi = Math.log10(maxHz)
  const t = Math.max(0, Math.min(1, x / width))
  return 10 ** (lo + t * (hi - lo))
}

export function formatSpectrumHz(hz: number): string {
  if (hz >= 10_000) return `${Math.round(hz / 1000)} kHz`
  if (hz >= 1000) return `${(hz / 1000).toFixed(1)} kHz`
  return `${Math.round(hz)} Hz`
}

/** Peak energy per log-spaced bar (0–1). */
export function sampleSpectrumBars(
  data: Uint8Array,
  sampleRate: number,
  fftSize: number,
  barCount: number,
  minHz = 20,
  maxHz = 16_000,
): number[] {
  const bars: number[] = []
  const ratio = maxHz / minHz

  for (let i = 0; i < barCount; i++) {
    const hz0 = minHz * ratio ** (i / barCount)
    const hz1 = minHz * ratio ** ((i + 1) / barCount)
    const b0 = hzToBin(hz0, sampleRate, fftSize)
    const b1 = hzToBin(hz1, sampleRate, fftSize)
    let peak = 0
    for (let b = b0; b <= b1; b++) {
      peak = Math.max(peak, (data[b] ?? 0) / 255)
    }
    bars.push(peak)
  }

  return bars
}

export const SPECTRUM_HZ_LABELS = [100, 500, 1000, 5000, 10000] as const

/** Compress 0–1 FFT peaks for display (bass rarely saturates the canvas). */
export function shapeSpectrumBarHeight(
  bars: number[],
  plotHeightPx: number,
  maxFill = 0.62,
): number[] {
  const peak = Math.max(0.06, ...bars)
  const cap = plotHeightPx * maxFill
  return bars.map((v) => {
    const norm = Math.min(1, v / peak)
    const shaped = norm ** 0.72
    return Math.max(2, shaped * cap)
  })
}
