import type { AudioReactiveState } from '@/types/visualizer'

export const PREVIEW_SAMPLE_RATE = 44100
export const PREVIEW_FFT_SIZE = 2048

const PREVIEW_BIN_COUNT = PREVIEW_FFT_SIZE / 2

/** Procedural audio-reactive frame for template listing hover previews. */
export function generateSyntheticPreviewAudio(
  timeSec: number,
  bpm = 128,
): {
  audio: AudioReactiveState
  frequencyData: Uint8Array
  sampleRate: number
  fftSize: number
} {
  const beatDur = 60 / bpm
  const barDur = beatDur * 4
  const barPhase = (timeSec % barDur) / barDur
  const beatPhase = (timeSec % beatDur) / beatDur
  const beatInBar = Math.floor((timeSec % barDur) / beatDur)

  const kickHit = beatPhase < 0.07 && (beatInBar === 0 || beatInBar === 2)
  const snareHit = beatPhase < 0.07 && (beatInBar === 1 || beatInBar === 3)

  const kickDecay = Math.exp(-beatPhase * 7)
  const snareDecay = Math.exp(-beatPhase * 5.5)
  const kick =
    kickHit ? 1 : beatInBar % 2 === 0 ? kickDecay * 0.82 : kickDecay * 0.18
  const snare =
    snareHit ? 1 : beatInBar % 2 === 1 ? snareDecay * 0.72 : snareDecay * 0.12

  const hihat = 0.35 + 0.55 * Math.abs(Math.sin(timeSec * Math.PI * 8))
  const bass = Math.min(1, 0.55 + kick * 0.65 + Math.sin(timeSec * 2.1) * 0.1)
  const mids = Math.min(1, 0.5 + snare * 0.55 + Math.sin(timeSec * 3.6 + 1.2) * 0.12)
  const treble = Math.min(1, 0.42 + hihat * 0.45 + Math.sin(timeSec * 5.4 + 0.4) * 0.1)
  const vocals = mids * 0.82
  const energy = (bass + mids + treble) / 3
  const volume = energy * 0.92
  const beatPulse = Math.pow(Math.max(0, Math.sin(barPhase * Math.PI * 4)), 2)

  const frequencyData = new Uint8Array(PREVIEW_BIN_COUNT)
  for (let i = 0; i < PREVIEW_BIN_COUNT; i++) {
    const hz = (i * PREVIEW_SAMPLE_RATE) / PREVIEW_FFT_SIZE
    let val = 0

    if (hz < 120) {
      val = bass * (0.8 + 0.2 * Math.sin(hz * 0.08 + timeSec * 9))
    } else if (hz < 2500) {
      val = mids * (0.65 + 0.35 * Math.sin(hz * 0.0018 + timeSec * 6.5))
    } else if (hz < 9000) {
      val = treble * (0.55 + 0.45 * Math.sin(hz * 0.0009 + timeSec * 11))
    } else {
      val = hihat * 0.5 * (0.5 + 0.5 * Math.sin(hz * 0.0004 + timeSec * 17))
    }

    if (kickHit && hz < 90) val = 1
    if (snareHit && hz > 180 && hz < 3200) val = Math.max(val, 0.95)

    frequencyData[i] = Math.min(255, Math.round(val * 255))
  }

  const audio: AudioReactiveState = {
    volume,
    bass,
    mids,
    treble,
    kick,
    kickHit,
    snare,
    snareHit,
    hihat,
    vocals,
    beat: beatPulse,
    energy,
    mood: 0.5 + Math.sin(timeSec * 0.45) * 0.22,
    rms: volume,
    beatPulse,
    intensity: 0.9,
    transient: kickHit || snareHit ? 1 : (kick + snare) * 0.25,
    envelopes: {
      bass: bass * 0.95,
      mids: mids * 0.9,
      treble: treble * 0.85,
      master: energy,
    },
    time: timeSec,
    bpmEstimate: bpm,
    barPhase,
  }

  return {
    audio,
    frequencyData,
    sampleRate: PREVIEW_SAMPLE_RATE,
    fftSize: PREVIEW_FFT_SIZE,
  }
}
