import { describe, expect, it } from 'vitest'
import {
  SPECTRUM_HZ_MIN_GAP,
  SPECTRUM_MAX_HZ,
  SPECTRUM_MIN_HZ,
  bandEnergy,
  clampSpectrumBandPass,
  formatSpectrumHz,
  hzFromLogT,
  hzToLogX,
  logTFromHz,
  logXToHz,
  magnetSpectrumDragHz,
  normalizeBandSensitivity,
  sampleSpectrumBars,
  scaledBandEnergy,
  shapeSpectrumBarHeight,
  snapSpectrumDragHz,
} from '@/utils/frequencySpectrum'

describe('hzToLogX / logXToHz', () => {
  it('round-trips frequencies on a log axis', () => {
    const width = 1000
    for (const hz of [20, 100, 1000, 5000, 16_000]) {
      const x = hzToLogX(hz, width)
      expect(logXToHz(x, width)).toBeCloseTo(hz, 6)
    }
  })

  it('clamps x outside the plot to the Hz range', () => {
    expect(logXToHz(-10, 400)).toBeCloseTo(SPECTRUM_MIN_HZ)
    expect(logXToHz(800, 400)).toBeCloseTo(SPECTRUM_MAX_HZ)
  })
})

describe('hzFromLogT / logTFromHz', () => {
  it('maps the ends of the slider to min and max Hz', () => {
    expect(hzFromLogT(0)).toBeCloseTo(SPECTRUM_MIN_HZ)
    expect(hzFromLogT(1)).toBeCloseTo(SPECTRUM_MAX_HZ)
    expect(logTFromHz(SPECTRUM_MIN_HZ)).toBeCloseTo(0)
    expect(logTFromHz(SPECTRUM_MAX_HZ)).toBeCloseTo(1)
  })
})

describe('formatSpectrumHz', () => {
  it('uses kHz for values at or above 1000', () => {
    expect(formatSpectrumHz(80)).toBe('80 Hz')
    expect(formatSpectrumHz(1500)).toBe('1.5 kHz')
    expect(formatSpectrumHz(10_000)).toBe('10 kHz')
  })
})

describe('normalizeBandSensitivity', () => {
  it('falls back and clamps', () => {
    expect(normalizeBandSensitivity(undefined)).toBe(1)
    expect(normalizeBandSensitivity('nope')).toBe(1)
    expect(normalizeBandSensitivity(0)).toBe(0.25)
    expect(normalizeBandSensitivity(9)).toBe(2.5)
  })
})

describe('bandEnergy', () => {
  it('averages FFT bins inside the Hz window', () => {
    const data = new Uint8Array(16)
    data.fill(0)
    data[2] = 255
    data[3] = 255
    const energy = bandEnergy(data, 44_100, 32, 2000, 5000)
    expect(energy).toBeGreaterThan(0)
    expect(energy).toBeLessThanOrEqual(1)
  })

  it('returns 0 when the window is inverted', () => {
    expect(bandEnergy(new Uint8Array(8), 44_100, 16, 8000, 100)).toBe(0)
  })
})

describe('scaledBandEnergy', () => {
  it('caps scaled energy at 1', () => {
    const data = new Uint8Array(32)
    data.fill(200)
    expect(scaledBandEnergy(data, 44_100, 64, 20, 16_000, 2.5)).toBe(1)
  })
})

describe('clampSpectrumBandPass', () => {
  it('keeps a minimum gap between high-pass and low-pass', () => {
    const { highPassHz, lowPassHz } = clampSpectrumBandPass(1000, 1020)
    expect(lowPassHz - highPassHz).toBeGreaterThanOrEqual(SPECTRUM_HZ_MIN_GAP)
  })
})

describe('snapSpectrumDragHz', () => {
  it('rounds bass to 1 Hz and mids to 5 Hz', () => {
    expect(snapSpectrumDragHz(87.4)).toBe(87)
    expect(snapSpectrumDragHz(1012)).toBe(1010)
  })

  it('uses 1 Hz steps in fine mode', () => {
    expect(snapSpectrumDragHz(1012.4, { fine: true })).toBe(1012)
  })
})

describe('magnetSpectrumDragHz', () => {
  it('snaps named drum bands when close to a target', () => {
    expect(magnetSpectrumDragHz('kick', 81)).toBe(80)
    expect(magnetSpectrumDragHz('Kick', 400)).toBe(400)
    expect(magnetSpectrumDragHz('lead', 80)).toBe(80)
  })
})

describe('sampleSpectrumBars / shapeSpectrumBarHeight', () => {
  it('returns one peak per bar and a positive display height', () => {
    const data = new Uint8Array(64)
    data[8] = 180
    const bars = sampleSpectrumBars(data, 44_100, 128, 8)
    expect(bars).toHaveLength(8)
    expect(Math.max(...bars)).toBeGreaterThan(0)

    const heights = shapeSpectrumBarHeight(bars, 100)
    expect(heights).toHaveLength(8)
    expect(heights.every((h) => h >= 2)).toBe(true)
  })
})
