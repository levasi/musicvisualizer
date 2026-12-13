import type { BakedAudioExport, BakedAudioFrame } from '@/engine/export/exportBakeCache'
import type { AudioReactiveState, VisualizerSettings } from '@/types/visualizer'

/** Silent music clip that drives homepage template previews (see scripts/make-preview-loop.sh). */
export const PREVIEW_LOOP_URL = '/audio/preview-loop.mp3'
/** Tempo of the clip (Essentia RhythmExtractor2013): 9.6 s = 6 bars at 150 BPM. */
export const PREVIEW_LOOP_BPM = 150
export const PREVIEW_LOOP_FPS = 30
/** How hard the clip drives layers (1 = like the editor). Lower = calmer cards. */
export const PREVIEW_LOOP_INTENSITY = 0.6

const SCALED_LEVELS = [
  'volume', 'bass', 'mids', 'treble', 'kick', 'snare', 'hihat', 'vocals',
  'beat', 'energy', 'mood', 'rms', 'beatPulse', 'intensity', 'transient',
] as const

let loopBuffer: Promise<AudioBuffer> | null = null
const bakes = new WeakMap<VisualizerSettings, Promise<BakedAudioExport>>()

/** Fetched and decoded once for all cards; never played. */
function loadLoop(): Promise<AudioBuffer> {
  loopBuffer ??= fetch(PREVIEW_LOOP_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to load ${PREVIEW_LOOP_URL}`)
      return res.arrayBuffer()
    })
    // An offline context decodes without the autoplay rules a live AudioContext hits.
    .then((data) => new OfflineAudioContext(2, 1, 44100).decodeAudioData(data))
    .then(doubled)
  loopBuffer.catch(() => {
    loopBuffer = null
  })
  return loopBuffer
}

/**
 * The clip twice, back to back. Keeping only the second copy's frames means the detectors and
 * smoothing already ran through one loop, so the seam looks like the middle of the song.
 */
function doubled(buffer: AudioBuffer): AudioBuffer {
  const out = new AudioBuffer({
    length: buffer.length * 2,
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: buffer.sampleRate,
  })
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel)
    out.copyToChannel(data, channel, 0)
    out.copyToChannel(data, channel, buffer.length)
  }
  return out
}

/** Per-frame spectrum, waveform and beat data for one loop, analyzed with a template's settings. */
export function bakePreviewLoop(settings: VisualizerSettings): Promise<BakedAudioExport> {
  let bake = bakes.get(settings)
  if (!bake) {
    bake = Promise.all([loadLoop(), import('@/engine/export/audioBake')]).then(
      async ([buffer, { bakeAudioFrames }]) => {
        const full = await bakeAudioFrames({ audioBuffer: buffer, settings, fps: PREVIEW_LOOP_FPS })
        const frames = full.frames.slice(Math.floor(full.frames.length / 2))
        return { ...full, frames: frames.map((frame) => calmFrame(frame, PREVIEW_LOOP_INTENSITY)) }
      },
    )
    bake.catch(() => bakes.delete(settings))
    bakes.set(settings, bake)
  }
  return bake
}

/** Scales levels, spectrum and waveform; beat timing (hits, BPM, bar phase) is kept as-is. */
function calmFrame(frame: BakedAudioFrame, amount: number): BakedAudioFrame {
  const reactive: AudioReactiveState = { ...frame.reactive }
  for (const key of SCALED_LEVELS) reactive[key] *= amount
  const { bass, mids, treble, master } = reactive.envelopes
  reactive.envelopes = { bass: bass * amount, mids: mids * amount, treble: treble * amount, master: master * amount }

  const wave = (data?: Uint8Array) => data?.map((v) => Math.round(128 + (v - 128) * amount))
  return {
    reactive,
    frequencyData: frame.frequencyData.map((v) => Math.round(v * amount)),
    waveformData: wave(frame.waveformData),
    waveformDataL: wave(frame.waveformDataL),
    waveformDataR: wave(frame.waveformDataR),
    bandPulses: frame.bandPulses,
  }
}
