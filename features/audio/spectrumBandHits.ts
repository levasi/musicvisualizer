import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import {
  bandEnergy,
  DEFAULT_BAND_HOLD_MS,
  DEFAULT_BAND_THRESHOLD,
  hzRangeFromLogCenter,
  normalizeBandSensitivity,
  SPECTRUM_BAND_HALF_WIDTH_LOG,
} from '~/features/audio/frequencySpectrum'

export interface SpectrumDriveSnapshot {
  data: Uint8Array
  sampleRate: number
  fftSize: number
}

/** Minimum energy rise for a hit, measured per reference frame (1/60 s). */
export const SPECTRUM_BAND_HIT_RISE_DELTA = 0.04
/** Rises are scaled to this frame length so hits don't depend on the frame rate. */
export const SPECTRUM_BAND_HIT_REFERENCE_FRAME_MS = 1000 / 60
/** A gap longer than this (or time going backwards) is a seek/loop: restart rise tracking. */
export const SPECTRUM_BAND_HIT_MAX_GAP_MS = 250

export interface SpectrumBandHitTracker {
  prevEnergy: number
  lastHitAt: number
  /** Time of the previous sample; NaN before the first one. */
  lastSampleAt: number
}

export function createSpectrumBandHitTracker(energy = 0): SpectrumBandHitTracker {
  return { prevEnergy: energy, lastHitAt: -Infinity, lastSampleAt: Number.NaN }
}

/** Baked per-band hit pulses for one frame (band id → 0–1). */
export type SpectrumBandPulses = Record<string, number>

export interface SpectrumBandHitSample {
  latched: boolean
  /** For spectrum graph labels (0–1). */
  displayLevel: number
}

export function sampleSpectrumBandHit(
  energy: number,
  tracker: SpectrumBandHitTracker,
  now: number,
  threshold = DEFAULT_BAND_THRESHOLD,
  holdMs = DEFAULT_BAND_HOLD_MS,
): SpectrumBandHitSample {
  const dtMs = now - tracker.lastSampleAt
  const continuous = dtMs > 0 && dtMs <= SPECTRUM_BAND_HIT_MAX_GAP_MS
  if (!continuous && now < tracker.lastHitAt) tracker.lastHitAt = -Infinity
  tracker.lastSampleAt = now

  const held = now - tracker.lastHitAt < holdMs
  const rise = continuous
    ? (energy - tracker.prevEnergy) * (SPECTRUM_BAND_HIT_REFERENCE_FRAME_MS / dtMs)
    : 0
  const hit = !held
    && energy > threshold
    && rise >= SPECTRUM_BAND_HIT_RISE_DELTA
  if (hit) tracker.lastHitAt = now
  tracker.prevEnergy = energy

  const latched = now - tracker.lastHitAt < holdMs
  return {
    latched,
    displayLevel: latched ? 1 : Math.min(0.5, energy * 0.85),
  }
}

export function bandEnergyForSpectrumBand(
  band: SpectrumFrequencyBand,
  spectrum: SpectrumDriveSnapshot,
): number {
  const { lowHz, highHz } = hzRangeFromLogCenter(
    band.centerHz,
    band.halfWidthLog ?? SPECTRUM_BAND_HALF_WIDTH_LOG,
  )
  const raw = bandEnergy(spectrum.data, spectrum.sampleRate, spectrum.fftSize, lowHz, highHz)
  return Math.min(1, raw * normalizeBandSensitivity(band.sensitivity))
}

/** False when the band is muted, or another band is soloed (`anySolo`). */
export function isSpectrumBandLive(band: SpectrumFrequencyBand, anySolo: boolean): boolean {
  return !band.muted && (!anySolo || band.solo)
}

interface SpectrumBandHitState {
  latched: boolean
  /** For spectrum graph labels (0–1). */
  displayLevel: number
  /** Layer modulation pulse (0–1). */
  pulse: number
}

const IDLE_HIT_STATE: SpectrumBandHitState = { latched: false, displayLevel: 0, pulse: 0 }

/** Per-band hit detection shared by the frequency graph and layer audio triggers. */
export class SpectrumBandHitTrackerStore {
  private trackers = new Map<string, SpectrumBandHitTracker>()
  private states = new Map<string, SpectrumBandHitState>()

  update(
    bands: SpectrumFrequencyBand[],
    spectrum: SpectrumDriveSnapshot | null,
    now = performance.now(),
  ) {
    const ids = new Set(bands.map((b) => b.id))
    for (const id of [...this.trackers.keys()]) {
      if (!ids.has(id)) this.removeBand(id)
    }

    if (!spectrum?.data.length) {
      for (const band of bands) this.states.set(band.id, IDLE_HIT_STATE)
      return
    }

    const anySolo = bands.some((band) => band.solo)
    for (const band of bands) {
      const energy = bandEnergyForSpectrumBand(band, spectrum)
      let tracker = this.trackers.get(band.id)
      if (!tracker) {
        tracker = createSpectrumBandHitTracker(energy)
        this.trackers.set(band.id, tracker)
      }
      if (!isSpectrumBandLive(band, anySolo)) {
        tracker.prevEnergy = energy
        tracker.lastHitAt = -Infinity
        tracker.lastSampleAt = now
        this.states.set(band.id, IDLE_HIT_STATE)
        continue
      }
      const sample = sampleSpectrumBandHit(energy, tracker, now, band.threshold, band.holdMs)
      const t = (now - tracker.lastHitAt) / (band.holdMs ?? DEFAULT_BAND_HOLD_MS)
      this.states.set(band.id, {
        latched: sample.latched,
        displayLevel: sample.displayLevel,
        pulse: sample.latched ? 1 - t * t : 0,
      })
    }
  }

  /** Use pre-computed pulses (export / baked previews) instead of live detection. */
  applyBakedPulses(bands: SpectrumFrequencyBand[], pulses: SpectrumBandPulses) {
    for (const band of bands) {
      const pulse = pulses[band.id] ?? 0
      this.states.set(
        band.id,
        pulse > 0 ? { latched: true, displayLevel: 1, pulse } : IDLE_HIT_STATE,
      )
    }
  }

  /** Current pulse for every band, for baking. */
  snapshotPulses(bands: SpectrumFrequencyBand[]): SpectrumBandPulses {
    const out: SpectrumBandPulses = {}
    for (const band of bands) out[band.id] = this.getHitPulse(band.id)
    return out
  }

  isLatched(bandId: string): boolean {
    return (this.states.get(bandId) ?? IDLE_HIT_STATE).latched
  }

  /** Layer modulation pulse: eases from 1 to 0 over the band's hold time. */
  getHitPulse(bandId: string): number {
    return (this.states.get(bandId) ?? IDLE_HIT_STATE).pulse
  }

  getDisplayLevel(bandId: string): number {
    return (this.states.get(bandId) ?? IDLE_HIT_STATE).displayLevel
  }

  removeBand(bandId: string) {
    this.trackers.delete(bandId)
    this.states.delete(bandId)
  }
}
