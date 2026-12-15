import { describe, expect, it } from 'vitest'
import { createOfflineAnalyserScratch, sampleOfflineAnalyserFrame } from '~/engine/export/offlineSpectrum'
import { offlineAnalyserSmoothing } from '~/engine/export/audioBake'
import { ANALYSER_MAX_DB, ANALYSER_MIN_DB, ANALYSER_SMOOTHING } from '~/features/audio/frequencySpectrum'

const SAMPLE_RATE = 48_000
const FFT_SIZE = 2048

function sine(bin: number, amplitude: number, seconds = 1) {
  const out = new Float32Array(SAMPLE_RATE * seconds)
  const hz = (bin * SAMPLE_RATE) / FFT_SIZE
  for (let i = 0; i < out.length; i++) out[i] = amplitude * Math.sin((2 * Math.PI * hz * i) / SAMPLE_RATE)
  return out
}

describe('sampleOfflineAnalyserFrame', () => {
  it('matches the Web Audio AnalyserNode level (Blackman window, 1/N scaling)', () => {
    const bin = 40
    const amplitude = 0.01
    const { frequencyData } = sampleOfflineAnalyserFrame(sine(bin, amplitude), SAMPLE_RATE, 0.5, FFT_SIZE)
    // Bin-centred sine: |X| = A · a0 / 2 with the Blackman a0 = 0.42.
    const expectedDb = 20 * Math.log10((amplitude * 0.42) / 2)
    const expectedByte = ((expectedDb - ANALYSER_MIN_DB) / (ANALYSER_MAX_DB - ANALYSER_MIN_DB)) * 255
    expect(Math.abs(frequencyData[bin]! - expectedByte)).toBeLessThanOrEqual(2)
  })

  it('smooths magnitudes across calls that share a scratch buffer', () => {
    const bin = 40
    const loud = sine(bin, 0.1)
    const silent = new Float32Array(SAMPLE_RATE)
    const scratch = createOfflineAnalyserScratch(FFT_SIZE)
    sampleOfflineAnalyserFrame(loud, SAMPLE_RATE, 0.5, FFT_SIZE, scratch, 0.8)
    const afterSilence = sampleOfflineAnalyserFrame(silent, SAMPLE_RATE, 0.5, FFT_SIZE, scratch, 0.8)
    const unsmoothed = sampleOfflineAnalyserFrame(silent, SAMPLE_RATE, 0.5, FFT_SIZE)
    expect(afterSilence.frequencyData[bin]!).toBeGreaterThan(unsmoothed.frequencyData[bin]!)
  })
})

describe('offlineAnalyserSmoothing', () => {
  it('compounds the live per-read smoothing to the export frame rate', () => {
    expect(offlineAnalyserSmoothing(60)).toBeCloseTo(ANALYSER_SMOOTHING, 6)
    expect(offlineAnalyserSmoothing(30)).toBeCloseTo(ANALYSER_SMOOTHING ** 2, 6)
  })
})
