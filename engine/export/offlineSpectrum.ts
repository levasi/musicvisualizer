const MIN_DB = -100
const MAX_DB = -30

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

function hannWindow(i: number, size: number): number {
  return 0.5 * (1 - Math.cos((2 * Math.PI * i) / (size - 1)))
}

export interface OfflineAnalyserFrame {
  frequencyData: Uint8Array
  waveformData: Uint8Array
  floatWaveform: Float32Array
}

/**
 * Extract AnalyserNode-style byte frequency + waveform data at a point in time.
 */
export function sampleOfflineAnalyserFrame(
  channel: Float32Array,
  sampleRate: number,
  timeSec: number,
  fftSize: number,
): OfflineAnalyserFrame {
  const half = fftSize / 2
  const center = Math.floor(timeSec * sampleRate)
  const start = Math.max(0, center - half)

  const real = new Float32Array(fftSize)
  const imag = new Float32Array(fftSize)
  const waveformData = new Uint8Array(fftSize)
  const floatWaveform = new Float32Array(fftSize)

  for (let i = 0; i < fftSize; i++) {
    const sample = channel[Math.min(start + i, channel.length - 1)] ?? 0
    const windowed = sample * hannWindow(i, fftSize)
    real[i] = windowed
    floatWaveform[i] = sample
    waveformData[i] = Math.max(0, Math.min(255, Math.round((sample + 1) * 127.5)))
  }

  fft(real, imag)

  const frequencyData = new Uint8Array(half)
  for (let i = 0; i < half; i++) {
    const mag = Math.sqrt(real[i]! * real[i]! + imag[i]! * imag[i]!) / half
    const db = 20 * Math.log10(mag + 1e-12)
    const norm = (db - MIN_DB) / (MAX_DB - MIN_DB)
    frequencyData[i] = Math.max(0, Math.min(255, Math.round(norm * 255)))
  }

  return { frequencyData, waveformData, floatWaveform }
}
