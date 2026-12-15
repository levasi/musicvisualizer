import { describe, expect, it } from 'vitest'
import { normalizeSpectrumBand } from '~/features/audio/frequencySpectrum'
import {
  createSpectrumBandHitTracker,
  sampleSpectrumBandHit,
  SpectrumBandHitTrackerStore,
} from '~/features/audio/spectrumBandHits'

/** Energy ramps 0 → 0.6 over 200 ms (0.05 per 1/60 s); count hits when sampled at `fps`. */
function hitsForRamp(fps: number) {
  const tracker = createSpectrumBandHitTracker(0)
  const frameMs = 1000 / fps
  let hits = 0
  for (let t = 0; t <= 200; t += frameMs) {
    const before = tracker.lastHitAt
    sampleSpectrumBandHit(Math.min(0.6, (t / 200) * 0.6), tracker, 1000 + t, 0.12, 220)
    if (tracker.lastHitAt !== before) hits++
  }
  return hits
}

describe('sampleSpectrumBandHit', () => {
  it('hits on the same rise at 30, 60 and 120 fps', () => {
    expect(hitsForRamp(30)).toBe(1)
    expect(hitsForRamp(60)).toBe(1)
    expect(hitsForRamp(120)).toBe(1)
  })

  it('does not hit across a seek, and releases a hold when time jumps back', () => {
    const tracker = createSpectrumBandHitTracker(0)
    sampleSpectrumBandHit(0, tracker, 5000, 0.12, 220)
    sampleSpectrumBandHit(0.5, tracker, 5016, 0.12, 220)
    expect(tracker.lastHitAt).toBe(5016)
    // Loop back to the start: no stuck hold, and the jump itself is not a rise.
    const sample = sampleSpectrumBandHit(0.9, tracker, 100, 0.12, 220)
    expect(sample.latched).toBe(false)
    const next = sampleSpectrumBandHit(0.9, tracker, 116, 0.12, 220)
    expect(next.latched).toBe(false)
  })

  it('ignores repeat samples of the same spectrum (extra paints)', () => {
    const tracker = createSpectrumBandHitTracker(0)
    sampleSpectrumBandHit(0.2, tracker, 1000, 0.12, 220)
    // A drag repaint reuses the same spectrum and timestamp: no rise, no hit.
    expect(sampleSpectrumBandHit(0.2, tracker, 1000, 0.12, 220).latched).toBe(false)
    // The next real frame rises 0.01 over a full frame: below the 0.04 delta.
    expect(sampleSpectrumBandHit(0.21, tracker, 1016.7, 0.12, 220).latched).toBe(false)
  })

  it('can hit at song time 0 (no hold before the first hit)', () => {
    const tracker = createSpectrumBandHitTracker(0)
    sampleSpectrumBandHit(0, tracker, 0, 0.12, 220)
    expect(sampleSpectrumBandHit(0.5, tracker, 16, 0.12, 220).latched).toBe(true)
  })
})

describe('SpectrumBandHitTrackerStore baked pulses', () => {
  it('round-trips pulses from snapshot to applyBakedPulses', () => {
    const band = normalizeSpectrumBand({ id: 'kick', name: 'Kick', centerHz: 60 })
    const store = new SpectrumBandHitTrackerStore()
    store.applyBakedPulses([band], { kick: 0.4 })
    expect(store.getHitPulse('kick')).toBe(0.4)
    expect(store.isLatched('kick')).toBe(true)
    expect(store.snapshotPulses([band])).toEqual({ kick: 0.4 })
    store.applyBakedPulses([band], {})
    expect(store.getHitPulse('kick')).toBe(0)
  })
})
