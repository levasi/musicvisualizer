import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import {
  bandEnergy,
  hzRangeFromLogCenter,
  normalizeBandSensitivity,
  SPECTRUM_BAND_HALF_WIDTH_LOG,
} from '~/utils/frequencySpectrum'

export interface SpectrumDriveSnapshot {
  data: Uint8Array
  sampleRate: number
  fftSize: number
}

/** Minimum band energy before a rise can count as a hit. */
export const SPECTRUM_BAND_HIT_ENERGY_MIN = 0.12
/** Minimum frame-to-frame energy rise for a hit. */
export const SPECTRUM_BAND_HIT_RISE_DELTA = 0.04
/** How long a hit stays active after detection (ms). */
export const SPECTRUM_BAND_HIT_LATCH_MS = 220
/** Layer modulation pulse decay after a band hit (ms). */
export const SPECTRUM_BAND_HIT_PULSE_MS = 160

export interface SpectrumBandHitTracker {
  prevEnergy: number
  lastHitAt: number
}

export interface SpectrumBandHitSample {
  latched: boolean
  /** For spectrum graph labels (0–1). */
  displayLevel: number
}

export function sampleSpectrumBandHit(
  energy: number,
  tracker: SpectrumBandHitTracker,
  now: number,
): SpectrumBandHitSample {
  const hit = energy > SPECTRUM_BAND_HIT_ENERGY_MIN
    && energy - tracker.prevEnergy >= SPECTRUM_BAND_HIT_RISE_DELTA
  if (hit) tracker.lastHitAt = now
  tracker.prevEnergy = energy

  const latched = now - tracker.lastHitAt < SPECTRUM_BAND_HIT_LATCH_MS
  return {
    latched,
    displayLevel: latched ? 1 : Math.min(0.5, energy * 0.85),
  }
}

export function bandEnergyForSpectrumBand(
  band: SpectrumFrequencyBand,
  spectrum: SpectrumDriveSnapshot,
  halfWidthLog = SPECTRUM_BAND_HALF_WIDTH_LOG,
): number {
  const { lowHz, highHz } = hzRangeFromLogCenter(band.centerHz, halfWidthLog)
  const raw = bandEnergy(spectrum.data, spectrum.sampleRate, spectrum.fftSize, lowHz, highHz)
  return Math.min(1, raw * normalizeBandSensitivity(band.sensitivity))
}

/** Per-band hit detection shared by the frequency graph and layer audio triggers. */
export class SpectrumBandHitTrackerStore {
  private trackers = new Map<string, SpectrumBandHitTracker>()
  private latched = new Map<string, boolean>()
  private displayLevels = new Map<string, number>()

  update(
    bands: SpectrumFrequencyBand[],
    spectrum: SpectrumDriveSnapshot | null,
    now = performance.now(),
    halfWidthLog = SPECTRUM_BAND_HALF_WIDTH_LOG,
  ) {
    const ids = new Set(bands.map((b) => b.id))
    for (const id of [...this.trackers.keys()]) {
      if (!ids.has(id)) {
        this.trackers.delete(id)
        this.latched.delete(id)
        this.displayLevels.delete(id)
      }
    }

    if (!spectrum?.data.length) {
      for (const band of bands) {
        this.latched.set(band.id, false)
        this.displayLevels.set(band.id, 0)
      }
      return
    }

    for (const band of bands) {
      const energy = bandEnergyForSpectrumBand(band, spectrum, halfWidthLog)
      let tracker = this.trackers.get(band.id)
      if (!tracker) {
        tracker = { prevEnergy: energy, lastHitAt: 0 }
        this.trackers.set(band.id, tracker)
      }
      const sample = sampleSpectrumBandHit(energy, tracker, now)
      this.latched.set(band.id, sample.latched)
      this.displayLevels.set(band.id, sample.displayLevel)
    }
  }

  isLatched(bandId: string): boolean {
    return this.latched.get(bandId) ?? false
  }

  /** Decaying 0–1 pulse for layer modulation — spikes on hit, not sustained while latched. */
  getHitPulse(bandId: string, now = performance.now()): number {
    const tracker = this.trackers.get(bandId)
    if (!tracker || tracker.lastHitAt <= 0) return 0
    const age = now - tracker.lastHitAt
    if (age >= SPECTRUM_BAND_HIT_PULSE_MS) return 0
    const t = age / SPECTRUM_BAND_HIT_PULSE_MS
    return 1 - t * t
  }

  getDisplayLevel(bandId: string): number {
    return this.displayLevels.get(bandId) ?? 0
  }

  removeBand(bandId: string) {
    this.trackers.delete(bandId)
    this.latched.delete(bandId)
    this.displayLevels.delete(bandId)
  }
}
