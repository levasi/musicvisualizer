import {
  analyzeAudioFrame,
  BeatDetector,
  createEmptyReactive,
  IsolatedOnsetDetector,
  smoothReactive,
} from '~/features/audio/audioAnalysis'
import type { AudioReactiveState, VisualizerSettings } from '~/types/visualizer'
import { DEFAULT_EXPORT_FPS, durationInFrames } from '~/engine/export/exportDimensions'
import {
  sampleOfflineAnalyserFrame,
  sampleOfflineWaveformBytes,
  createOfflineAnalyserScratch,
} from '~/engine/export/offlineSpectrum'
import type { BakedAudioExport, BakedAudioFrame } from '~/engine/export/exportBakeCache'
import type { OfflineAnalyserScratch } from '~/engine/export/offlineSpectrum'
import { ANALYSER_REFERENCE_FPS, ANALYSER_SMOOTHING } from '~/features/audio/frequencySpectrum'
import { SpectrumBandHitTrackerStore } from '~/features/audio/spectrumBandHits'
import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'

/**
 * Per-frame smoothing that matches the live analyser over time: live preview applies
 * ANALYSER_SMOOTHING once per read at ~60 fps, so at `fps` it compounds 60 / fps times.
 */
export function offlineAnalyserSmoothing(fps: number): number {
  return ANALYSER_SMOOTHING ** (ANALYSER_REFERENCE_FPS / Math.max(1, fps))
}

/** Feed one frame into band hit detection, on song time so frame rate and render speed don't matter. */
function trackBandHits(
  store: SpectrumBandHitTrackerStore,
  bands: SpectrumFrequencyBand[],
  frequencyData: Uint8Array,
  sampleRate: number,
  fftSize: number,
  timeSec: number,
) {
  store.update(bands, { data: frequencyData, sampleRate, fftSize }, timeSec * 1000)
}

export interface AudioBakeOptions {
  audioBuffer: AudioBuffer
  settings: VisualizerSettings
  fps?: number
  trimStartSec?: number
  trimEndSec?: number
  onProgress?: (progress: number) => void
  signal?: AbortSignal
}

async function yieldToMain() {
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
}

async function warmupDetectors(
  channel: Float32Array,
  sampleRate: number,
  fps: number,
  fftSize: number,
  settings: VisualizerSettings,
  beatDetector: BeatDetector,
  snareDetector: IsolatedOnsetDetector,
  untilSec: number,
  scratch: OfflineAnalyserScratch,
  smoothing: number,
  bandHits: SpectrumBandHitTrackerStore,
  bands: SpectrumFrequencyBand[],
) {
  if (untilSec <= 0) return

  const prevWaveform = new Float32Array(fftSize)
  const ctx = { sampleRate, fftSize }
  // Step back from `untilSec` on the export's frame grid, so the first export frame
  // lands exactly one frame after the last warm-up sample (even for off-grid trims).
  const frames = Math.floor(untilSec * fps + 1e-6)

  for (let frame = 0; frame < frames; frame++) {
    const timeSec = untilSec - (frames - frame) / fps
    const { frequencyData, waveformData } = sampleOfflineAnalyserFrame(
      channel,
      sampleRate,
      timeSec,
      fftSize,
      scratch,
      smoothing,
    )
    if (bands.length) trackBandHits(bandHits, bands, frequencyData, sampleRate, fftSize, timeSec)
    analyzeAudioFrame(
      frequencyData,
      waveformData,
      ctx,
      prevWaveform,
      beatDetector,
      snareDetector,
      settings.sensitivity,
      settings.kickSensitivity,
      settings.kickFrequencyHz,
      settings.kickBandHalfWidthHz,
      settings.snareSensitivity,
      settings.snareFrequencyHz,
      settings.snareBandHalfWidthHz,
      settings.projectBpm,
      timeSec,
    )
    if (frame % 32 === 0) await yieldToMain()
  }
}

export async function bakeAudioFrames(options: AudioBakeOptions): Promise<BakedAudioExport> {
  const { audioBuffer, settings, onProgress, signal } = options
  const fps = options.fps ?? DEFAULT_EXPORT_FPS
  const fftSize = 2048
  const sampleRate = audioBuffer.sampleRate
  const channel = audioBuffer.getChannelData(0)
  const channelR =
    audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : channel
  const trimStartSec = Math.max(0, options.trimStartSec ?? 0)
  const trimEndSec = Math.min(
    audioBuffer.duration,
    options.trimEndSec ?? audioBuffer.duration,
  )
  const exportDurationSec = Math.max(0, trimEndSec - trimStartSec)
  const totalFrames = durationInFrames(exportDurationSec, fps)

  const beatDetector = new BeatDetector()
  const snareDetector = new IsolatedOnsetDetector()
  // One scratch for warm-up and export so analyser smoothing carries across the trim point.
  const scratch = createOfflineAnalyserScratch(fftSize)
  const smoothing = offlineAnalyserSmoothing(fps)
  const bands = settings.frequencyBands ?? []
  const bandHits = new SpectrumBandHitTrackerStore()
  await warmupDetectors(
    channel,
    sampleRate,
    fps,
    fftSize,
    settings,
    beatDetector,
    snareDetector,
    trimStartSec,
    scratch,
    smoothing,
    bandHits,
    bands,
  )

  const prevWaveform = new Float32Array(fftSize)
  const waveRScratch = new Uint8Array(fftSize)
  let smoothed = createEmptyReactive()

  const frames: BakedAudioFrame[] = new Array(totalFrames)
  const ctx = { sampleRate, fftSize }

  for (let frame = 0; frame < totalFrames; frame++) {
    if (signal?.aborted) {
      throw new DOMException('Audio bake aborted', 'AbortError')
    }

    const timeSec = trimStartSec + frame / fps
    const { frequencyData, waveformData } = sampleOfflineAnalyserFrame(
      channel,
      sampleRate,
      timeSec,
      fftSize,
      scratch,
      smoothing,
    )
    if (bands.length) trackBandHits(bandHits, bands, frequencyData, sampleRate, fftSize, timeSec)
    sampleOfflineWaveformBytes(channelR, sampleRate, timeSec, fftSize, waveRScratch)

    if (prevWaveform.length !== waveformData.length) {
      prevWaveform.fill(0)
    }

    const { reactive: raw } = analyzeAudioFrame(
      frequencyData,
      waveformData,
      ctx,
      prevWaveform,
      beatDetector,
      snareDetector,
      settings.sensitivity,
      settings.kickSensitivity,
      settings.kickFrequencyHz,
      settings.kickBandHalfWidthHz,
      settings.snareSensitivity,
      settings.snareFrequencyHz,
      settings.snareBandHalfWidthHz,
      settings.projectBpm,
      timeSec,
    )

    smoothed = smoothReactive(smoothed, raw, settings.smoothing)
    const reactive: AudioReactiveState = {
      ...smoothed,
      intensity: Math.min(1, smoothed.intensity * settings.intensity),
      time: timeSec,
    }

    frames[frame] = {
      reactive,
      frequencyData: new Uint8Array(frequencyData),
      waveformData: new Uint8Array(waveformData),
      waveformDataL: new Uint8Array(waveformData),
      waveformDataR: new Uint8Array(waveRScratch),
      bandPulses: bands.length ? bandHits.snapshotPulses(bands) : undefined,
    }

    if (onProgress && (frame === 0 || frame % 15 === 0 || frame === totalFrames - 1)) {
      onProgress((frame + 1) / Math.max(1, totalFrames))
    }

    if (frame % 32 === 0) await yieldToMain()
  }

  return { frames, sampleRate, fftSize }
}

export async function decodeAudioBlob(blob: Blob): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer()
  const ctx = new AudioContext()
  try {
    return await ctx.decodeAudioData(arrayBuffer.slice(0))
  } finally {
    await ctx.close()
  }
}
