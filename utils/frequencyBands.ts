import type { FrequencyBands } from '~/types/visualizer'

/**
 * Map frequency bin index to approximate Hz given sample rate and FFT size.
 * binHz = (binIndex * sampleRate) / fftSize
 */
export function binToHz(binIndex: number, sampleRate: number, fftSize: number): number {
  return (binIndex * sampleRate) / fftSize
}

/**
 * Extract bass / mids / treble energy from AnalyserNode frequency data.
 *
 * Web Audio flow:
 * 1. AudioBufferSourceNode or MediaElementSource → AnalyserNode
 * 2. analyser.getByteFrequencyData() fills 0–255 per bin
 * 3. We average bins in Hz ranges (bass ~20–250Hz, mids ~250–2kHz, treble ~2k–16kHz)
 */
export function extractFrequencyBands(
  frequencyData: Uint8Array,
  sampleRate: number,
  fftSize: number,
  sensitivity = 1,
): FrequencyBands {
  let bassSum = 0
  let bassCount = 0
  let midSum = 0
  let midCount = 0
  let trebleSum = 0
  let trebleCount = 0
  let totalSum = 0

  const binCount = frequencyData.length

  for (let i = 0; i < binCount; i++) {
    const hz = binToHz(i, sampleRate, fftSize)
    const value = frequencyData[i]! / 255

    totalSum += value

    if (hz < 250) {
      bassSum += value
      bassCount++
    } else if (hz < 2000) {
      midSum += value
      midCount++
    } else if (hz < 16000) {
      trebleSum += value
      trebleCount++
    }
  }

  const norm = (sum: number, count: number) =>
    count > 0 ? Math.min(1, (sum / count) * sensitivity) : 0

  return {
    volume: Math.min(1, (totalSum / binCount) * sensitivity),
    bass: norm(bassSum, bassCount),
    mids: norm(midSum, midCount),
    treble: norm(trebleSum, trebleCount),
  }
}

/** Smooth band values for less jittery visuals */
export function smoothBands(
  current: FrequencyBands,
  target: FrequencyBands,
  factor: number,
): FrequencyBands {
  const lerp = (a: number, b: number) => a + (b - a) * (1 - factor)
  return {
    volume: lerp(current.volume, target.volume),
    bass: lerp(current.bass, target.bass),
    mids: lerp(current.mids, target.mids),
    treble: lerp(current.treble, target.treble),
  }
}

/** Parse hex color to RGB tuple */
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Fit aspect ratio inside max bounds (object-fit: contain) */
export function aspectRatioToSize(
  ratio: string,
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } {
  let ratioW: number
  let ratioH: number
  switch (ratio) {
    case '9:16':
      ratioW = 9
      ratioH = 16
      break
    case '1:1':
      ratioW = 1
      ratioH = 1
      break
    case '16:9':
    default:
      ratioW = 16
      ratioH = 9
      break
  }

  if (maxWidth <= 0 || maxHeight <= 0) {
    return { width: 0, height: 0 }
  }

  const scale = Math.min(maxWidth / ratioW, maxHeight / ratioH)
  return {
    width: Math.round(ratioW * scale),
    height: Math.round(ratioH * scale),
  }
}

/** Parse URL query params into partial settings */
export function parseEmbedQuery(query: Record<string, unknown>): {
  preset?: string
  settings: Partial<import('~/types/visualizer').VisualizerSettings>
  audioUrl?: string
  autoplay?: boolean
} {
  const str = (key: string) => {
    const v = query[key]
    if (v == null) return undefined
    if (Array.isArray(v)) return v[0] != null ? String(v[0]) : undefined
    return String(v)
  }

  const settings: Partial<import('~/types/visualizer').VisualizerSettings> = {}

  if (str('primary')) settings.primaryColor = `#${str('primary')!.replace('#', '')}`
  if (str('secondary')) settings.secondaryColor = `#${str('secondary')!.replace('#', '')}`
  if (str('bg')) settings.backgroundColor = str('bg')!.startsWith('#') ? str('bg')! : `#${str('bg')}`
  if (str('sensitivity')) settings.sensitivity = parseFloat(str('sensitivity')!)
  if (str('smoothing')) settings.smoothing = parseFloat(str('smoothing')!)
  if (str('glow')) settings.glowIntensity = parseFloat(str('glow')!)
  if (str('particles')) settings.particleCount = parseInt(str('particles')!, 10)
  if (str('aspect')) settings.aspectRatio = str('aspect') as import('~/types/visualizer').AspectRatio
  if (str('intensity')) settings.intensity = parseFloat(str('intensity')!)
  if (str('mode')) settings.renderMode = str('mode') as import('~/types/visualizer').RenderMode
  if (str('embed')) settings.embedDisplayMode = str('embed') as import('~/types/visualizer').EmbedDisplayMode
  if (str('artwork')) settings.artworkImage = str('artwork')!

  return {
    preset: str('preset'),
    settings,
    audioUrl: str('audio') || str('audioUrl'),
    autoplay: str('autoplay') === 'true' || str('autoplay') === '1',
  }
}
