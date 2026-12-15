import { ANALYSER_MAX_DB, ANALYSER_MIN_DB } from '~/features/audio/frequencySpectrum'

const blackmanCache = new Map<number, Float32Array>()

/** Blackman window (α = 0.16), the window the Web Audio AnalyserNode applies. */
function getBlackmanWindow(size: number): Float32Array {
  const cached = blackmanCache.get(size)
  if (cached) return cached
  const window = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const phase = (2 * Math.PI * i) / size
    window[i] = 0.42 - 0.5 * Math.cos(phase) + 0.08 * Math.cos(2 * phase)
  }
  blackmanCache.set(size, window)
  return window
}

/** Radix-2 Cooley–Tukey FFT (in-place, power-of-two size). */
function fft(real: Float32Array, imag: Float32Array) {
  const n = real.length
  let j = 0
  for (let i = 1; i < n; i++) {
    let bit = n >> 1
    while (j & bit) {
      j ^= bit
      bit >>= 1
    }
    j ^= bit
    if (i < j) {
      const tr = real[i]!
      const ti = imag[i]!
      real[i] = real[j]!
      imag[i] = imag[j]!
      real[j] = tr
      imag[j] = ti
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    const wLenR = Math.cos(ang)
    const wLenI = Math.sin(ang)
    for (let i = 0; i < n; i += len) {
      let wR = 1
      let wI = 0
      for (let k = 0; k < len / 2; k++) {
        const uR = real[i + k]!
        const uI = imag[i + k]!
        const vR = real[i + k + len / 2]! * wR - imag[i + k + len / 2]! * wI
        const vI = real[i + k + len / 2]! * wI + imag[i + k + len / 2]! * wR
        real[i + k] = uR + vR
        imag[i + k] = uI + vI
        real[i + k + len / 2] = uR - vR
        imag[i + k + len / 2] = uI - vI
        const nextWR = wR * wLenR - wI * wLenI
        wI = wR * wLenI + wI * wLenR
        wR = nextWR
      }
    }
  }
}

export interface OfflineAnalyserFrame {
  frequencyData: Uint8Array
  waveformData: Uint8Array
  floatWaveform: Float32Array
}

export interface OfflineAnalyserScratch {
  real: Float32Array
  imag: Float32Array
  waveformData: Uint8Array
  floatWaveform: Float32Array
  frequencyData: Uint8Array
  /** Smoothed linear magnitudes carried between frames (AnalyserNode smoothingTimeConstant). */
  smoothedMagnitude: Float32Array
}

export function createOfflineAnalyserScratch(fftSize: number): OfflineAnalyserScratch {
  return {
    real: new Float32Array(fftSize),
    imag: new Float32Array(fftSize),
    waveformData: new Uint8Array(fftSize),
    floatWaveform: new Float32Array(fftSize),
    frequencyData: new Uint8Array(fftSize / 2),
    smoothedMagnitude: new Float32Array(fftSize / 2),
  }
}

/**
 * Extract AnalyserNode-style byte frequency + waveform data at a point in time.
 * Follows the Web Audio spec: Blackman window, 1/N magnitude scaling, and
 * `smoothing` blended with the previous call's magnitudes (pass the same scratch
 * for consecutive frames). Use 0 for an unsmoothed snapshot.
 */
export function sampleOfflineAnalyserFrame(
  channel: Float32Array,
  sampleRate: number,
  timeSec: number,
  fftSize: number,
  scratch?: OfflineAnalyserScratch,
  smoothing = 0,
): OfflineAnalyserFrame {
  const buffers = scratch ?? createOfflineAnalyserScratch(fftSize)
  const half = fftSize / 2
  const center = Math.floor(timeSec * sampleRate)
  const start = Math.max(0, center - half)
  const window = getBlackmanWindow(fftSize)
  const last = channel.length - 1

  buffers.imag.fill(0)

  for (let i = 0; i < fftSize; i++) {
    const sample = channel[Math.min(start + i, last)] ?? 0
    buffers.real[i] = sample * window[i]!
    buffers.floatWaveform[i] = sample
    buffers.waveformData[i] = Math.max(0, Math.min(255, Math.round((sample + 1) * 127.5)))
  }

  fft(buffers.real, buffers.imag)

  const tau = Math.max(0, Math.min(1, smoothing))
  const smoothed = buffers.smoothedMagnitude
  for (let i = 0; i < half; i++) {
    const mag = Math.sqrt(buffers.real[i]! * buffers.real[i]! + buffers.imag[i]! * buffers.imag[i]!) / fftSize
    const prev = smoothed[i]!
    const blended = tau * (Number.isFinite(prev) ? prev : 0) + (1 - tau) * mag
    smoothed[i] = blended
    const db = 20 * Math.log10(blended + 1e-12)
    const norm = (db - ANALYSER_MIN_DB) / (ANALYSER_MAX_DB - ANALYSER_MIN_DB)
    buffers.frequencyData[i] = Math.max(0, Math.min(255, Math.round(norm * 255)))
  }

  return {
    frequencyData: buffers.frequencyData,
    waveformData: buffers.waveformData,
    floatWaveform: buffers.floatWaveform,
  }
}

/**
 * Time-domain byte waveform only (no FFT) — used for stereo L/R bake paths.
 */
export function sampleOfflineWaveformBytes(
  channel: Float32Array,
  sampleRate: number,
  timeSec: number,
  fftSize: number,
  out: Uint8Array,
): Uint8Array {
  const half = fftSize / 2
  const center = Math.floor(timeSec * sampleRate)
  const start = Math.max(0, center - half)
  const last = channel.length - 1
  const n = Math.min(fftSize, out.length)
  for (let i = 0; i < n; i++) {
    const sample = channel[Math.min(start + i, last)] ?? 0
    out[i] = Math.max(0, Math.min(255, Math.round((sample + 1) * 127.5)))
  }
  return out
}
