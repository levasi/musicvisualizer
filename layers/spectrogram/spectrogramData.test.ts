import { describe, expect, it } from 'vitest'
import {
  createSpectrogramLayer,
  isSpectrogramAtFactoryDefaults,
} from '@/layers/spectrogram/model'
import {
  SPECTROGRAM_BINS,
  SPECTROGRAM_ROWS,
  SpectrogramRowShaper,
  buildSpectrogramBinMap,
  gateSpectrogramLevel,
  pushSpectrogramRows,
  spectrogramRowStep,
} from '@/layers/spectrogram/spectrogramData'

describe('spectrogramRowStep', () => {
  it('advances by song time, not by frame', () => {
    expect(spectrogramRowStep(null, 1)).toEqual({ row: 30, advance: 0, reset: true })
    // A 15 fps frame later: two rows at 30 rows/s.
    expect(spectrogramRowStep(30, 1 + 1 / 15).advance).toBe(2)
    // Paused (same time): nothing moves.
    expect(spectrogramRowStep(30, 1)).toEqual({ row: 30, advance: 0, reset: false })
  })

  it('resets on a backwards seek or a jump past the whole history', () => {
    expect(spectrogramRowStep(300, 2).reset).toBe(true)
    expect(spectrogramRowStep(30, 1 + 10).reset).toBe(true)
  })
})

describe('buildSpectrogramBinMap', () => {
  it('runs low → high pitch across the field', () => {
    const map = buildSpectrogramBinMap(SPECTROGRAM_BINS, 48_000, 2048)
    expect(map.lo[0]!).toBeLessThan(map.lo[SPECTROGRAM_BINS - 1]!)
  })

  it('interpolates the narrow low bins and peak-picks the wide high bins', () => {
    const map = buildSpectrogramBinMap(SPECTROGRAM_BINS, 48_000, 2048)
    expect(map.frac[0]!).toBeGreaterThanOrEqual(0)
    expect(map.frac[SPECTROGRAM_BINS - 1]!).toBe(-1)
  })
})

describe('gateSpectrogramLevel', () => {
  it('applies gain after the noise floor', () => {
    expect(gateSpectrogramLevel(0.2, 0.2, 2)).toBe(0)
    expect(gateSpectrogramLevel(0.6, 0.2, 1)).toBeCloseTo(0.5)
    expect(gateSpectrogramLevel(0.6, 0.2, 4)).toBe(1)
  })
})

describe('SpectrogramRowShaper', () => {
  it('rises faster than it falls and stays flat on silence', () => {
    const map = buildSpectrogramBinMap(SPECTROGRAM_BINS, 48_000, 2048)
    const shaper = new SpectrogramRowShaper()
    const loud = new Uint8Array(1024).fill(255)
    const up = shaper.next(loud, map, 0, 1)[80]!
    expect(up).toBeGreaterThan(0.4)
    const down = shaper.next(new Uint8Array(1024), map, 0, 1)[80]!
    expect(up - down).toBeLessThan(up * 0.2)
    shaper.reset()
    expect(shaper.next(null, map, 0, 1)[80]).toBe(0)
  })
})

describe('pushSpectrogramRows', () => {
  it('shifts older rows back and writes the newest row at the front', () => {
    const history = new Uint8Array(SPECTROGRAM_BINS * SPECTROGRAM_ROWS)
    const row = new Float32Array(SPECTROGRAM_BINS).fill(1)
    expect(pushSpectrogramRows(history, row, 0)).toBe(false)
    pushSpectrogramRows(history, row, 1)
    expect(history[0]).toBe(255)
    pushSpectrogramRows(history, new Float32Array(SPECTROGRAM_BINS), 1)
    expect(history[0]).toBe(0)
    expect(history[SPECTROGRAM_BINS]).toBe(255)
  })
})

describe('createSpectrogramLayer', () => {
  it('starts at factory defaults and clamps bad input', () => {
    expect(isSpectrogramAtFactoryDefaults(createSpectrogramLayer())).toBe(true)
    const layer = createSpectrogramLayer({ gain: 99, background: 'yes' as never })
    expect(layer.gain).toBe(4)
    expect(layer.background).toBe(true)
  })
})
