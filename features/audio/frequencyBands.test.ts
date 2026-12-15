import { describe, expect, it } from 'vitest'
import {
  binToHz,
  extractFrequencyBands,
  hexToRgb,
  smoothBands,
} from '@/features/audio/frequencyBands'

describe('binToHz', () => {
  it('maps bin index through sampleRate / fftSize', () => {
    expect(binToHz(0, 44_100, 2048)).toBe(0)
    expect(binToHz(1, 44_100, 2048)).toBeCloseTo(44_100 / 2048)
  })
})

describe('extractFrequencyBands', () => {
  it('puts energy into bass, mids, and treble by Hz', () => {
    const fftSize = 2048
    const sampleRate = 44_100
    const data = new Uint8Array(fftSize / 2)

    const bassBin = Math.round((80 * fftSize) / sampleRate)
    const midBin = Math.round((800 * fftSize) / sampleRate)
    data[bassBin] = 255
    data[midBin] = 128

    const bands = extractFrequencyBands(data, sampleRate, fftSize, 1)
    expect(bands.bass).toBeGreaterThan(bands.treble)
    expect(bands.mids).toBeGreaterThan(0)
    expect(bands.volume).toBeGreaterThan(0)
    expect(bands.volume).toBeLessThanOrEqual(1)
  })
})

describe('smoothBands', () => {
  it('lerps toward the target', () => {
    const current = { volume: 0, bass: 0, mids: 0, treble: 0 }
    const target = { volume: 1, bass: 1, mids: 1, treble: 1 }
    const next = smoothBands(current, target, 0.5)
    expect(next.bass).toBeCloseTo(0.5)
  })
})

describe('hexToRgb', () => {
  it('parses six-digit hex', () => {
    expect(hexToRgb('#4f8f0e')).toEqual([79, 143, 14])
  })
})
