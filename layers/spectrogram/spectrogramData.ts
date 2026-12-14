/**
 * Audio → history math for the 3D spectrogram layer. No three.js here, so it is cheap to
 * import and easy to test; `field3d.ts` only uploads the history and draws it.
 */

/** Frequency bins across the field (log-spaced, low → high). Matches the homepage hero. */
export const SPECTROGRAM_BINS = 160
/** Time slices kept in history (row 0 = newest, at the front of the field). */
export const SPECTROGRAM_ROWS = 110
/** History rows per second of song time. */
export const SPECTROGRAM_ROWS_PER_SEC = 30

export const SPECTROGRAM_MIN_HZ = 30
export const SPECTROGRAM_MAX_HZ = 16_000

/** Neighbour-averaging passes across frequency: rounds peaks into soft hills. */
const BLUR_PASSES = 3
/** Per-row easing toward the new spectrum: rise faster than fall, like a meter. */
const ATTACK = 0.45
const RELEASE = 0.12

/**
 * FFT bin range per field bin (index 0 = lowest pitch). Field bins narrower than one FFT
 * bin interpolate between neighbours (`frac` ≥ 0); wider ones take the loudest FFT bin.
 */
export interface SpectrogramBinMap {
  lo: Int32Array
  hi: Int32Array
  /** Interpolation weight toward `hi`, or -1 when the bin takes the peak over lo..hi. */
  frac: Float32Array
}

export function buildSpectrogramBinMap(
  bins: number,
  sampleRate: number,
  fftSize: number,
  minHz = SPECTROGRAM_MIN_HZ,
  maxHz = SPECTROGRAM_MAX_HZ,
): SpectrogramBinMap {
  const lo = new Int32Array(bins)
  const hi = new Int32Array(bins)
  const frac = new Float32Array(bins)
  const lastBin = Math.max(0, fftSize / 2 - 1)
  const hzPerBin = sampleRate / fftSize
  const top = Math.min(maxHz, sampleRate / 2)
  const hzAt = (t: number) => minHz * (top / minHz) ** t
  const fftBinAt = (hz: number) => Math.min(lastBin, Math.max(0, hz / hzPerBin))

  for (let b = 0; b < bins; b++) {
    const b0 = fftBinAt(hzAt(b / bins))
    const b1 = fftBinAt(hzAt((b + 1) / bins))
    if (b1 - b0 < 1) {
      const center = fftBinAt(hzAt((b + 0.5) / bins))
      lo[b] = Math.floor(center)
      hi[b] = Math.min(lastBin, lo[b]! + 1)
      frac[b] = center - lo[b]!
    } else {
      lo[b] = Math.floor(b0)
      hi[b] = Math.min(lastBin, Math.ceil(b1))
      frac[b] = -1
    }
  }
  return { lo, hi, frac }
}

/** Loudness after the noise-floor gate and gain (0–1). */
export function gateSpectrogramLevel(raw: number, floor: number, gain: number): number {
  const gated = (raw - floor) / Math.max(1e-3, 1 - floor)
  return gated <= 0 ? 0 : Math.min(1, gated * gain)
}

/**
 * Turns analyser bytes into one smoothed history row (0–1 per field bin): log-spaced
 * sampling, floor/gain, a blur across frequency, then attack/release easing against the
 * previous row. Keeps its own state, so feed it rows in song order.
 */
export class SpectrogramRowShaper {
  private readonly raw: Float32Array
  private readonly scratch: Float32Array
  readonly smoothed: Float32Array

  constructor(readonly bins = SPECTROGRAM_BINS) {
    this.raw = new Float32Array(bins)
    this.scratch = new Float32Array(bins)
    this.smoothed = new Float32Array(bins)
  }

  reset() {
    this.smoothed.fill(0)
  }

  next(
    frequencyData: Uint8Array | null,
    map: SpectrogramBinMap,
    floor: number,
    gain: number,
  ): Float32Array {
    const n = this.bins
    const f = this.raw
    if (!frequencyData?.length) {
      f.fill(0)
    } else {
      for (let b = 0; b < n; b++) {
        const a = map.lo[b]!
        const z = map.hi[b]!
        const t = map.frac[b]!
        let v: number
        if (t >= 0) {
          v = ((frequencyData[a] ?? 0) * (1 - t) + (frequencyData[z] ?? 0) * t) / 255
        } else {
          let peak = 0
          for (let i = a; i <= z; i++) {
            const x = frequencyData[i] ?? 0
            if (x > peak) peak = x
          }
          v = peak / 255
        }
        f[b] = gateSpectrogramLevel(v, floor, gain)
      }
    }

    const tmp = this.scratch
    for (let pass = 0; pass < BLUR_PASSES; pass++) {
      for (let b = 0; b < n; b++) {
        const l = f[Math.max(0, b - 1)]!
        const r = f[Math.min(n - 1, b + 1)]!
        tmp[b] = (l + 2 * f[b]! + r) * 0.25
      }
      f.set(tmp)
    }

    const out = this.smoothed
    for (let b = 0; b < n; b++) {
      const target = f[b]!
      const prev = out[b]!
      out[b] = prev + (target - prev) * (target > prev ? ATTACK : RELEASE)
    }
    return out
  }
}

/**
 * How many history rows to push for a new song time. Rows are pinned to song time, so the
 * field moves at the same speed at any frame rate, freezes when paused, and exports match
 * the preview. `reset` means time jumped backwards or past the whole history (seek/loop).
 */
export function spectrogramRowStep(
  prevRow: number | null,
  timeSec: number,
  rowsPerSec = SPECTROGRAM_ROWS_PER_SEC,
  rowCount = SPECTROGRAM_ROWS,
): { row: number; advance: number; reset: boolean } {
  const row = Math.floor(timeSec * rowsPerSec + 1e-6)
  if (prevRow === null || row < prevRow || row - prevRow > rowCount) {
    return { row, advance: 0, reset: true }
  }
  return { row, advance: row - prevRow, reset: false }
}

/**
 * Row-major history (row 0 = newest): shift back `count` rows and write `row` into the
 * fresh ones. Returns false when nothing moved.
 */
export function pushSpectrogramRows(
  history: Uint8Array,
  row: Float32Array,
  count: number,
  bins = SPECTROGRAM_BINS,
  rows = SPECTROGRAM_ROWS,
): boolean {
  if (count <= 0) return false
  const n = Math.min(count, rows)
  history.copyWithin(bins * n, 0, bins * (rows - n))
  for (let r = 0; r < n; r++) {
    for (let b = 0; b < bins; b++) {
      history[r * bins + b] = Math.round(Math.min(1, Math.max(0, row[b]!)) * 255)
    }
  }
  return true
}
