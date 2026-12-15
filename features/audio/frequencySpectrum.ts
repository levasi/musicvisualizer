/** Log-spaced spectrum sampling and Hz ↔ canvas mapping for frequency graphs. */

import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import { toColorInputValue } from '~/utils/colorInput'

export const SPECTRUM_MIN_HZ = 20
export const SPECTRUM_MAX_HZ = 16_000
export const SPECTRUM_HZ_MIN_GAP = 80

/** Live AnalyserNode settings. Offline export analysis mirrors them so band hits match the preview. */
export const ANALYSER_SMOOTHING = 0.8
export const ANALYSER_MIN_DB = -100
export const ANALYSER_MAX_DB = -30
/** Rate live preview reads the analyser at; AnalyserNode smoothing applies once per read. */
export const ANALYSER_REFERENCE_FPS = 60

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

/** Log-fraction half-width for spectrum band windows (matches the frequency graph). */
export const SPECTRUM_BAND_HALF_WIDTH_LOG = 0.0045

export const DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG = SPECTRUM_BAND_HALF_WIDTH_LOG
export const MIN_SPECTRUM_BAND_HALF_WIDTH_LOG = 0.002
export const MAX_SPECTRUM_BAND_HALF_WIDTH_LOG = 0.5

/** Drag/hit target — wider than drawn band, scales with visual width. */
export function spectrumBandHitHalfWidthLog(visualHalfWidthLog: number): number {
  return Math.max(visualHalfWidthLog * 3.5, visualHalfWidthLog + 0.006)
}

/** Approximate band width as % of the log-frequency graph span. */
export function spectrumBandWidthPercent(halfWidthLog: number, minHz = 20, maxHz = 16_000): number {
  const span = Math.log10(maxHz) - Math.log10(minHz)
  if (span <= 0) return 0
  return (2 * halfWidthLog / span) * 100
}

/**
 * Hz window centered on `centerHz` with constant visual width on a log-frequency axis.
 * `halfWidthLogFraction` is each side as a fraction of the full log span (e.g. 0.06 ≈ 12% of graph width).
 */
export function hzRangeFromLogCenter(
  centerHz: number,
  halfWidthLogFraction: number,
  minHz = 20,
  maxHz = 16_000,
): { lowHz: number; highHz: number } {
  const lo = Math.log10(minHz)
  const hi = Math.log10(maxHz)
  const center = Math.log10(Math.max(minHz, Math.min(maxHz, centerHz)))
  const half = halfWidthLogFraction * (hi - lo)
  return {
    lowHz: Math.max(minHz, 10 ** (center - half)),
    highHz: Math.min(maxHz, 10 ** (center + half)),
  }
}

/** Mean FFT energy (0–1) inside an Hz window. */
export function bandEnergy(
  data: Uint8Array,
  sampleRate: number,
  fftSize: number,
  minHz: number,
  maxHz: number,
): number {
  const b0 = hzToBin(minHz, sampleRate, fftSize)
  const b1 = hzToBin(maxHz, sampleRate, fftSize)
  if (b1 < b0) return 0
  let sum = 0
  for (let i = b0; i <= b1; i++) {
    sum += (data[i] ?? 0) / 255
  }
  return sum / (b1 - b0 + 1)
}

export const DEFAULT_BAND_SENSITIVITY = 1
export const MIN_BAND_SENSITIVITY = 0.25
export const MAX_BAND_SENSITIVITY = 2.5

export function normalizeBandSensitivity(value: unknown): number {
  const raw = Number(value)
  if (!Number.isFinite(raw)) return DEFAULT_BAND_SENSITIVITY
  return Math.max(MIN_BAND_SENSITIVITY, Math.min(MAX_BAND_SENSITIVITY, raw))
}

/** Scaled band energy (0–1) using per-band sensitivity. */
export function scaledBandEnergy(
  data: Uint8Array,
  sampleRate: number,
  fftSize: number,
  minHz: number,
  maxHz: number,
  sensitivity = DEFAULT_BAND_SENSITIVITY,
): number {
  const raw = bandEnergy(data, sampleRate, fftSize, minHz, maxHz)
  return Math.min(1, raw * normalizeBandSensitivity(sensitivity))
}

export const DEFAULT_BAND_THRESHOLD = 0.12
export const MIN_BAND_THRESHOLD = 0.02
export const MAX_BAND_THRESHOLD = 1

export const DEFAULT_BAND_HOLD_MS = 220
export const MIN_BAND_HOLD_MS = 40
export const MAX_BAND_HOLD_MS = 1000

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const raw = Number(value)
  if (!Number.isFinite(raw)) return fallback
  return Math.max(min, Math.min(max, raw))
}

/** Fills missing or invalid per-band settings with defaults. */
export function normalizeSpectrumBand(
  band: Partial<SpectrumFrequencyBand> & Pick<SpectrumFrequencyBand, 'id' | 'name' | 'centerHz'>,
  fallbackHalfWidthLog = DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG,
): SpectrumFrequencyBand {
  return {
    id: band.id,
    name: band.name,
    centerHz: band.centerHz,
    sensitivity: normalizeBandSensitivity(band.sensitivity ?? DEFAULT_BAND_SENSITIVITY),
    halfWidthLog: clampNumber(
      band.halfWidthLog,
      MIN_SPECTRUM_BAND_HALF_WIDTH_LOG,
      MAX_SPECTRUM_BAND_HALF_WIDTH_LOG,
      fallbackHalfWidthLog,
    ),
    threshold: clampNumber(band.threshold, MIN_BAND_THRESHOLD, MAX_BAND_THRESHOLD, DEFAULT_BAND_THRESHOLD),
    holdMs: clampNumber(band.holdMs, MIN_BAND_HOLD_MS, MAX_BAND_HOLD_MS, DEFAULT_BAND_HOLD_MS),
    color: toColorInputValue(band.color, ''),
    muted: band.muted === true,
    solo: band.solo === true,
  }
}

/** Centre and log half-width that cover a low–high Hz range. */
export function logCenterFromHzRange(
  lowHz: number,
  highHz: number,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ,
): { centerHz: number; halfWidthLog: number } {
  const lo = Math.max(minHz, Math.min(lowHz, highHz))
  const hi = Math.min(maxHz, Math.max(lowHz, highHz))
  const span = Math.log10(maxHz) - Math.log10(minHz)
  return {
    centerHz: Math.round(Math.sqrt(lo * hi)),
    halfWidthLog: clampNumber(
      Math.log10(hi / lo) / 2 / span,
      MIN_SPECTRUM_BAND_HALF_WIDTH_LOG,
      MAX_SPECTRUM_BAND_HALF_WIDTH_LOG,
      DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG,
    ),
  }
}

export interface SpectrumBandPreset {
  name: string
  lowHz: number
  highHz: number
  threshold: number
  holdMs: number
}

/** One-click starting points for common instruments. */
export const SPECTRUM_BAND_PRESETS: SpectrumBandPreset[] = [
  { name: 'Kick', lowHz: 40, highHz: 120, threshold: 0.2, holdMs: 220 },
  { name: 'Bass', lowHz: 60, highHz: 250, threshold: 0.18, holdMs: 300 },
  { name: 'Snare', lowHz: 150, highHz: 400, threshold: 0.14, holdMs: 160 },
  { name: 'Vocals', lowHz: 300, highHz: 3000, threshold: 0.1, holdMs: 250 },
  { name: 'Hi-hat', lowHz: 6000, highHz: 12000, threshold: 0.06, holdMs: 80 },
]

export function formatSpectrumHz(hz: number): string {
  if (hz >= 10_000) return `${Math.round(hz / 1000)} kHz`
  if (hz >= 1000) return `${(hz / 1000).toFixed(1)} kHz`
  return `${Math.round(hz)} Hz`
}

/** Map slider position 0–1 to Hz on a log scale. */
export function hzFromLogT(
  t: number,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ,
): number {
  const lo = Math.log10(minHz)
  const hi = Math.log10(maxHz)
  const clamped = Math.max(0, Math.min(1, t))
  return 10 ** (lo + clamped * (hi - lo))
}

/** Map Hz to slider position 0–1 on a log scale. */
export function logTFromHz(
  hz: number,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ,
): number {
  const lo = Math.log10(minHz)
  const hi = Math.log10(maxHz)
  const v = Math.log10(Math.max(minHz, Math.min(maxHz, hz)))
  return (v - lo) / (hi - lo)
}

/** Keep high-pass below low-pass with a minimum Hz gap. */
export function clampSpectrumHz(hz: number): number {
  return Math.max(SPECTRUM_MIN_HZ, Math.min(SPECTRUM_MAX_HZ, hz))
}

export function clampSpectrumBandPass(
  highPassHz: number,
  lowPassHz: number,
): { highPassHz: number; lowPassHz: number } {
  let hp = snapSpectrumDragHz(highPassHz, { minHz: SPECTRUM_MIN_HZ, maxHz: SPECTRUM_MAX_HZ })
  let lp = snapSpectrumDragHz(lowPassHz, { minHz: SPECTRUM_MIN_HZ, maxHz: SPECTRUM_MAX_HZ })

  if (lp <= hp + SPECTRUM_HZ_MIN_GAP) {
    lp = Math.min(SPECTRUM_MAX_HZ, hp + SPECTRUM_HZ_MIN_GAP)
  }
  if (hp >= lp - SPECTRUM_HZ_MIN_GAP) {
    hp = Math.max(SPECTRUM_MIN_HZ, lp - SPECTRUM_HZ_MIN_GAP)
  }

  return { highPassHz: hp, lowPassHz: lp }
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

/** Snap dragged band centers to sensible steps (kick / snare / hi-hat ranges). */
export function snapSpectrumDragHz(
  hz: number,
  options?: { fine?: boolean; minHz?: number; maxHz?: number },
): number {
  const minHz = options?.minHz ?? 20
  const maxHz = options?.maxHz ?? 16_000
  const clamped = Math.max(minHz, Math.min(maxHz, hz))
  if (options?.fine) return Math.round(clamped)

  let snapped: number
  if (clamped < 250) snapped = Math.round(clamped)
  else if (clamped < 2500) snapped = Math.round(clamped / 5) * 5
  else if (clamped < 10_000) snapped = Math.round(clamped / 10) * 10
  else snapped = Math.round(clamped / 25) * 25

  return Math.max(minHz, Math.min(maxHz, snapped))
}

const DRUM_MAGNET_TARGETS: Record<string, number[]> = {
  kick: [60, 80, 100, 120, 150, 180, 200],
  snare: [150, 180, 200, 220, 250, 1000, 1100, 1200, 2000, 2500],
  hihat: [5000, 6000, 7000, 8000, 9000, 10_000, 12_000, 14_000],
}

/** Gentle magnetic snap for named drum bands when the pointer is already close. */
export function magnetSpectrumDragHz(bandName: string, hz: number): number {
  const key = bandName.trim().toLowerCase()
  const targets = DRUM_MAGNET_TARGETS[key]
  if (!targets?.length) return hz

  const logHz = Math.log10(hz)
  let best = hz
  let bestDist = Infinity
  for (const target of targets) {
    const dist = Math.abs(Math.log10(target) - logHz)
    if (dist < bestDist) {
      bestDist = dist
      best = target
    }
  }
  return bestDist <= 0.018 ? best : hz
}

/** Preserve grab offset on a log-frequency axis while dragging. */
export function hzFromLogDragOffset(
  pointerHz: number,
  offsetLog: number,
  minHz = 20,
  maxHz = 16_000,
): number {
  const lo = Math.log10(minHz)
  const hi = Math.log10(maxHz)
  const pointerLog = Math.log10(Math.max(minHz, Math.min(maxHz, pointerHz)))
  const nextLog = Math.max(lo, Math.min(hi, pointerLog + offsetLog))
  return 10 ** nextLog
}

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

/** Visible frequency window of the zoomable spectrum graph. */
export interface SpectrumView {
  minHz: number
  maxHz: number
}

export const FULL_SPECTRUM_VIEW: SpectrumView = { minHz: SPECTRUM_MIN_HZ, maxHz: SPECTRUM_MAX_HZ }

/** Narrowest zoom: 0.15 decades (~41% ratio, e.g. 40–56 Hz). */
export const MIN_SPECTRUM_VIEW_LOG_SPAN = 0.15

export function isFullSpectrumView(view: SpectrumView): boolean {
  return view.minHz <= SPECTRUM_MIN_HZ * 1.001 && view.maxHz >= SPECTRUM_MAX_HZ * 0.999
}

/** Keep a view inside 20 Hz–16 kHz and no narrower than the minimum zoom span. */
export function clampSpectrumView(view: SpectrumView): SpectrumView {
  const fullLo = Math.log10(SPECTRUM_MIN_HZ)
  const fullHi = Math.log10(SPECTRUM_MAX_HZ)
  let lo = Math.log10(Math.max(1, view.minHz))
  let hi = Math.log10(Math.max(1, view.maxHz))
  if (hi < lo) [lo, hi] = [hi, lo]
  const span = Math.min(fullHi - fullLo, Math.max(MIN_SPECTRUM_VIEW_LOG_SPAN, hi - lo))
  const center = (lo + hi) / 2
  lo = center - span / 2
  hi = center + span / 2
  if (lo < fullLo) {
    hi += fullLo - lo
    lo = fullLo
  }
  if (hi > fullHi) {
    lo -= hi - fullHi
    hi = fullHi
  }
  return { minHz: 10 ** Math.max(fullLo, lo), maxHz: 10 ** Math.min(fullHi, hi) }
}

/** Zoom around `anchorHz`; factor < 1 zooms in, > 1 zooms out. */
export function zoomSpectrumView(view: SpectrumView, anchorHz: number, factor: number): SpectrumView {
  const lo = Math.log10(view.minHz)
  const hi = Math.log10(view.maxHz)
  const anchor = Math.log10(Math.max(view.minHz, Math.min(view.maxHz, anchorHz)))
  const span = hi - lo
  const fullSpan = Math.log10(SPECTRUM_MAX_HZ) - Math.log10(SPECTRUM_MIN_HZ)
  const nextSpan = Math.max(MIN_SPECTRUM_VIEW_LOG_SPAN, Math.min(fullSpan, span * factor))
  // Keep the anchor at the same screen fraction.
  const t = span > 0 ? (anchor - lo) / span : 0.5
  const nextLo = anchor - t * nextSpan
  return clampSpectrumView({ minHz: 10 ** nextLo, maxHz: 10 ** (nextLo + nextSpan) })
}

/** Pan by a fraction of the visible width (positive moves toward higher Hz). */
export function panSpectrumView(view: SpectrumView, widthFraction: number): SpectrumView {
  const lo = Math.log10(view.minHz)
  const hi = Math.log10(view.maxHz)
  const shift = (hi - lo) * widthFraction
  const fullLo = Math.log10(SPECTRUM_MIN_HZ)
  const fullHi = Math.log10(SPECTRUM_MAX_HZ)
  const clampedShift = Math.max(fullLo - lo, Math.min(fullHi - hi, shift))
  return { minHz: 10 ** (lo + clampedShift), maxHz: 10 ** (hi + clampedShift) }
}

/** X position of `hz` in a view; not clamped, so off-screen frequencies land outside 0…width. */
export function hzToViewX(hz: number, width: number, view: SpectrumView): number {
  const lo = Math.log10(view.minHz)
  const hi = Math.log10(view.maxHz)
  return ((Math.log10(Math.max(1, hz)) - lo) / (hi - lo)) * width
}

/** Axis ticks on a 1-2-5 grid, spaced at least `minSpacingPx` apart. */
export function spectrumViewTicks(view: SpectrumView, width: number, minSpacingPx: number): number[] {
  const candidates: number[] = []
  const startDecade = Math.floor(Math.log10(view.minHz))
  const endDecade = Math.ceil(Math.log10(view.maxHz))
  for (const steps of [[1], [1, 5], [1, 2, 5], [1, 2, 3, 4, 5, 6, 7, 8, 9]]) {
    const ticks: number[] = []
    for (let d = startDecade; d <= endDecade; d++) {
      for (const m of steps) {
        const hz = m * 10 ** d
        if (hz >= view.minHz && hz <= view.maxHz) ticks.push(hz)
      }
    }
    let ok = true
    for (let i = 1; i < ticks.length; i++) {
      if (hzToViewX(ticks[i]!, width, view) - hzToViewX(ticks[i - 1]!, width, view) < minSpacingPx) {
        ok = false
        break
      }
    }
    if (!ok) break
    candidates.splice(0, candidates.length, ...ticks)
  }
  return candidates
}

export function formatSpectrumTick(hz: number): string {
  if (hz >= 1000) {
    const k = hz / 1000
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`
  }
  return String(Math.round(hz))
}

/** Spectrum values with a linear mapping to 0–1: unit = (value − offset) × scale. */
export interface SpectrumCurveSource {
  values: ArrayLike<number>
  sampleRate: number
  fftSize: number
  offset: number
  scale: number
}

export function curveSourceFromBytes(data: Uint8Array, sampleRate: number, fftSize: number): SpectrumCurveSource {
  return { values: data, sampleRate, fftSize, offset: 0, scale: 1 / 255 }
}

export function curveSourceFromDb(
  db: Float32Array,
  sampleRate: number,
  fftSize: number,
  minDb: number,
  maxDb: number,
): SpectrumCurveSource {
  return { values: db, sampleRate, fftSize, offset: minDb, scale: 1 / Math.max(1e-6, maxDb - minDb) }
}

/**
 * Sample a spectrum into `out.length` log-spaced columns across `view` (0–1 each).
 * Columns wider than a bin take the peak bin; narrower columns interpolate between
 * neighbouring bins so the low end draws as a smooth curve instead of steps.
 */
export function sampleSpectrumCurve(source: SpectrumCurveSource, view: SpectrumView, out: Float32Array): Float32Array {
  const { values, sampleRate, fftSize, offset, scale } = source
  const n = out.length
  const binCount = Math.min(values.length, fftSize / 2)
  if (n === 0 || binCount < 2 || sampleRate <= 0) {
    out.fill(0)
    return out
  }
  const binPerHz = fftSize / sampleRate
  const lo = Math.log10(view.minHz)
  const span = Math.log10(view.maxHz) - lo
  const lastBin = binCount - 1
  const unit = (v: number) => {
    const u = (v - offset) * scale
    return u > 0 ? (u < 1 ? u : 1) : 0
  }

  for (let i = 0; i < n; i++) {
    const f0 = 10 ** (lo + (span * i) / n) * binPerHz
    const f1 = 10 ** (lo + (span * (i + 1)) / n) * binPerHz
    if (f1 - f0 >= 1) {
      const b0 = Math.max(0, Math.ceil(f0))
      const b1 = Math.min(lastBin, Math.floor(f1))
      let peak = -Infinity
      for (let b = b0; b <= b1; b++) {
        const v = values[b]!
        if (v > peak) peak = v
      }
      out[i] = peak === -Infinity ? 0 : unit(peak)
    } else {
      const f = Math.min(lastBin, Math.max(0, (f0 + f1) / 2))
      const b = Math.min(lastBin - 1, Math.floor(f))
      const t = f - b
      // Interpolate in the source's own units (dB stays perceptually smooth).
      out[i] = unit(values[b]! * (1 - t) + values[b + 1]! * t)
    }
  }
  return out
}
