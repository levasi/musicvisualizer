import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import {
  bandEnergy,
  DEFAULT_BAND_HOLD_MS,
  DEFAULT_BAND_THRESHOLD,
  hzRangeFromLogCenter,
  normalizeBandSensitivity,
  SPECTRUM_BAND_HALF_WIDTH_LOG,
} from '~/utils/frequencySpectrum'

export interface SpectrumDriveSnapshot {
  data: Uint8Array
  sampleRate: number
  fftSize: number
}

/** Minimum frame-to-frame energy rise for a hit. */
export const SPECTRUM_BAND_HIT_RISE_DELTA = 0.04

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
  threshold = DEFAULT_BAND_THRESHOLD,
  holdMs = DEFAULT_BAND_HOLD_MS,
): SpectrumBandHitSample {
  const held = now - tracker.lastHitAt < holdMs
  const hit = !held
    && energy > threshold
    && energy - tracker.prevEnergy >= SPECTRUM_BAND_HIT_RISE_DELTA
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
        tracker = { prevEnergy: energy, lastHitAt: 0 }
        this.trackers.set(band.id, tracker)
      }
      if (!isSpectrumBandLive(band, anySolo)) {
        tracker.prevEnergy = energy
        tracker.lastHitAt = 0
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
