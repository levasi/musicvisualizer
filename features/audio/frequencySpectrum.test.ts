import { describe, expect, it } from 'vitest'
import {
  FULL_SPECTRUM_VIEW,
  MIN_SPECTRUM_VIEW_LOG_SPAN,
  SPECTRUM_HZ_MIN_GAP,
  SPECTRUM_MAX_HZ,
  SPECTRUM_MIN_HZ,
  bandEnergy,
  clampSpectrumBandPass,
  curveSourceFromBytes,
  curveSourceFromDb,
  hzToViewX,
  isFullSpectrumView,
  panSpectrumView,
  sampleSpectrumCurve,
  spectrumViewTicks,
  zoomSpectrumView,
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
} from '@/features/audio/frequencySpectrum'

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

describe('spectrum view zoom/pan', () => {
  it('zooms around the anchor and keeps it at the same screen position', () => {
    const before = hzToViewX(100, 1000, FULL_SPECTRUM_VIEW)
    const zoomed = zoomSpectrumView(FULL_SPECTRUM_VIEW, 100, 0.5)
    expect(zoomed.maxHz / zoomed.minHz).toBeLessThan(SPECTRUM_MAX_HZ / SPECTRUM_MIN_HZ)
    expect(hzToViewX(100, 1000, zoomed)).toBeCloseTo(before, 6)
  })

  it('never zooms out past the full range or in past the minimum span', () => {
    expect(isFullSpectrumView(zoomSpectrumView(FULL_SPECTRUM_VIEW, 1000, 4))).toBe(true)
    let v = FULL_SPECTRUM_VIEW
    for (let i = 0; i < 50; i++) v = zoomSpectrumView(v, 60, 0.5)
    expect(Math.log10(v.maxHz / v.minHz)).toBeCloseTo(MIN_SPECTRUM_VIEW_LOG_SPAN, 6)
    expect(v.minHz).toBeGreaterThanOrEqual(SPECTRUM_MIN_HZ)
  })

  it('pans within the full range', () => {
    const v = panSpectrumView({ minHz: 40, maxHz: 400 }, -10)
    expect(v.minHz).toBeCloseTo(SPECTRUM_MIN_HZ, 6)
    expect(v.maxHz / v.minHz).toBeCloseTo(10, 6)
  })
})

describe('spectrumViewTicks', () => {
  it('adds finer ticks when zoomed in', () => {
    const full = spectrumViewTicks(FULL_SPECTRUM_VIEW, 600, 30)
    const zoomed = spectrumViewTicks({ minHz: 40, maxHz: 200 }, 600, 30)
    expect(full).toContain(100)
    expect(zoomed).toEqual(expect.arrayContaining([50, 100, 200]))
    expect(zoomed.length).toBeGreaterThan(3)
  })
})

describe('sampleSpectrumCurve', () => {
  it('interpolates between bins when columns are narrower than a bin', () => {
    const fftSize = 2048
    const sampleRate = 48_000
    const data = new Uint8Array(fftSize / 2)
    data[2] = 0
    data[3] = 255
    const view = { minHz: 2 * (sampleRate / fftSize), maxHz: 3 * (sampleRate / fftSize) }
    const out = sampleSpectrumCurve(curveSourceFromBytes(data, sampleRate, fftSize), view, new Float32Array(10))
    for (let i = 1; i < out.length; i++) expect(out[i]!).toBeGreaterThan(out[i - 1]!)
  })

  it('takes the peak bin when a column spans many bins', () => {
    const data = new Uint8Array(1024)
    data[500] = 255
    const out = sampleSpectrumCurve(
      curveSourceFromBytes(data, 48_000, 2048),
      { minHz: 20, maxHz: 16_000 },
      new Float32Array(4),
    )
    expect(Math.max(...out)).toBe(1)
  })

  it('maps dB with -Infinity (silence) to 0', () => {
    const db = new Float32Array(8192).fill(-Infinity)
    const out = sampleSpectrumCurve(
      curveSourceFromDb(db, 48_000, 16384, -100, -25),
      { minHz: 20, maxHz: 200 },
      new Float32Array(50),
    )
    expect(Array.from(out).every((v) => v === 0)).toBe(true)
  })
})
