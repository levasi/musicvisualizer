import { createEmptyReactive } from '@/features/audio/audioAnalysis'
import type { AudioReactiveState } from '@/types/visualizer'

export const PREVIEW_SAMPLE_RATE = 44100
export const PREVIEW_FFT_SIZE = 2048

const frequencyData = new Uint8Array(PREVIEW_FFT_SIZE / 2)
const waveformData = new Uint8Array(PREVIEW_FFT_SIZE)
const waveformDataL = new Uint8Array(PREVIEW_FFT_SIZE)
const waveformDataR = new Uint8Array(PREVIEW_FFT_SIZE)

const TWO_PI = Math.PI * 2

/** One mono sample in [-1, 1]: a kick tone on the beat plus mid/high tones that keep moving. */
function sampleAt(t: number, timeSec: number, kick: number, level: number, phase: number): number {
  const bass = kick * 0.6 * Math.sin(TWO_PI * 55 * t + phase)
  const mid = level * 0.25 * Math.sin(TWO_PI * 220 * t + timeSec * 3 + phase)
  const high = level * 0.12 * Math.sin(TWO_PI * 880 * t + timeSec * 5 + phase * 2)
  return Math.max(-1, Math.min(1, bass + mid + high))
}

/**
 * Silent music stand-in at `bpm`: a kick on every beat over a continuous, slowly swelling bed,
 * as both a spectrum and a waveform — no audio file needed.
 */
export function sampleSyntheticBeat(timeSec: number, bpm: number, prevTimeSec: number) {
  const beats = (timeSec * bpm) / 60
  const kick = Math.exp(-(beats % 1) * 4)
  const hit = Math.floor(beats) !== Math.floor((prevTimeSec * bpm) / 60)
  // Never fully silent between beats, so layers keep moving like with real music.
  const level = (0.35 + 0.65 * kick) * (0.9 + 0.1 * Math.sin(timeSec * 0.7))

  for (let i = 0; i < frequencyData.length; i++) {
    // Bass-heavy but with real energy up top, so layers listening to treble bands move too.
    const tilt = 0.4 + 0.6 * Math.exp(-i / 120)
    // Drifting ripple so neighbouring bars differ instead of pulsing as one block.
    const ripple = 0.7 + 0.3 * Math.sin(i * 0.9 + timeSec * 4)
    frequencyData[i] = Math.round(255 * level * tilt * ripple)
  }

  for (let n = 0; n < waveformData.length; n++) {
    const t = n / PREVIEW_SAMPLE_RATE
    const left = sampleAt(t, timeSec, kick, level, 0)
    const right = sampleAt(t, timeSec, kick, level, 0.6)
    waveformDataL[n] = Math.round(128 + 127 * left)
    waveformDataR[n] = Math.round(128 + 127 * right)
    waveformData[n] = Math.round(128 + 127 * ((left + right) / 2))
  }

  const audio: AudioReactiveState = {
    ...createEmptyReactive(),
    volume: level,
    bass: level,
    mids: level * 0.6,
    treble: level * 0.4,
    kick,
    kickHit: hit,
    beat: kick,
    beatPulse: kick,
    energy: level,
    rms: level * 0.5,
    intensity: level,
    transient: hit ? 1 : 0,
    envelopes: { bass: level, mids: level * 0.6, treble: level * 0.4, master: level },
    time: timeSec,
    bpmEstimate: bpm,
    barPhase: (beats / 4) % 1,
  }

  return { audio, frequencyData, waveformData, waveformDataL, waveformDataR }
}
