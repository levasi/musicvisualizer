import type { AudioReactiveState } from '~/types/visualizer'

export interface HitLedChannel {
  id: string
  label: string
  color: string
  glow: string
}

export const HIT_LED_CHANNELS: HitLedChannel[] = [
  { id: 'kick', label: 'Kick', color: '#ff2d95', glow: 'rgba(255,45,149,0.85)' },
  { id: 'snare', label: 'Snare', color: '#4d9fff', glow: 'rgba(77,159,255,0.85)' },
  { id: 'hihat', label: 'Hi-hat', color: '#5eead4', glow: 'rgba(94,234,212,0.8)' },
  { id: 'bass', label: 'Bass', color: '#a855f7', glow: 'rgba(168,85,247,0.8)' },
  { id: 'vocals', label: 'Vocals', color: '#4ade80', glow: 'rgba(74,222,128,0.8)' },
  { id: 'beat', label: 'Beat', color: '#fbbf24', glow: 'rgba(251,191,36,0.85)' },
  { id: 'energy', label: 'Energy', color: '#fb923c', glow: 'rgba(251,146,60,0.8)' },
  { id: 'transient', label: 'Hit', color: '#f472b6', glow: 'rgba(244,114,182,0.8)' },
]

export const HIT_LED_LATCH_MS = 220

function peakHit(
  current: number,
  prev: number,
  delta = 0.06,
  floor = 0.18,
  sensitivity = 1,
): boolean {
  const sens = Math.max(0.25, sensitivity)
  const adjDelta = delta / sens
  const adjFloor = floor / sens
  return current > adjFloor && current - prev >= adjDelta
}

/** Live signal level 0–1 for dim LED glow between hits. */
export function channelLevel(id: string, r: AudioReactiveState): number {
  switch (id) {
    case 'kick':
      return r.kick
    case 'snare':
      return r.snare
    case 'hihat':
      return r.hihat
    case 'bass':
      return r.bass
    case 'vocals':
      return r.vocals
    case 'beat':
      return Math.max(r.beat, r.beatPulse)
    case 'energy':
      return Math.max(r.energy, r.rms, r.volume)
    case 'transient':
      return r.transient
    default:
      return 0
  }
}

/** Frame hit detection (call every audio sample). */
export function detectChannelHit(
  id: string,
  r: AudioReactiveState,
  prev: AudioReactiveState,
  hitLedSensitivity = 1,
  kickSensitivity = 1,
  snareSensitivity = 1,
): boolean {
  const beatFloor = 0.55 / Math.max(0.25, hitLedSensitivity)
  switch (id) {
    case 'kick':
      return r.kickHit || peakHit(r.kick, prev.kick, 0.035, 0.12, kickSensitivity)
    case 'snare':
      return r.snareHit || peakHit(r.snare, prev.snare, 0.05, 0.18, snareSensitivity)
    case 'hihat':
      return peakHit(r.hihat, prev.hihat, 0.06, 0.15, hitLedSensitivity)
    case 'bass':
      return peakHit(r.bass, prev.bass, 0.05, 0.2, hitLedSensitivity)
    case 'vocals':
      return peakHit(r.vocals, prev.vocals, 0.05, 0.18, hitLedSensitivity)
    case 'beat':
      return r.beat > beatFloor || peakHit(r.beat, prev.beat, 0.1, 0.25, hitLedSensitivity)
    case 'energy':
      return peakHit(r.energy, prev.energy, 0.04, 0.22, hitLedSensitivity)
    case 'transient':
      return peakHit(r.transient, prev.transient, 0.05, 0.15, hitLedSensitivity)
    default:
      return false
  }
}

export function createSilentReactive(): AudioReactiveState {
  return {
    volume: 0,
    bass: 0,
    mids: 0,
    treble: 0,
    kick: 0,
    kickHit: false,
    snare: 0,
    snareHit: false,
    hihat: 0,
    vocals: 0,
    beat: 0,
    energy: 0,
    mood: 0,
    rms: 0,
    beatPulse: 0,
    intensity: 0,
    transient: 0,
    envelopes: { bass: 0, mids: 0, treble: 0, master: 0 },
    time: 0,
    bpmEstimate: 120,
    barPhase: 0,
  }
}

/** Build LED brightness from latched hit times + live levels. */
export function computeLedLevels(
  reactive: AudioReactiveState,
  hitLatch: Record<string, number>,
  now = performance.now(),
  hitLedSensitivity = 1,
  kickSensitivity = 1,
  snareSensitivity = 1,
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const ch of HIT_LED_CHANNELS) {
    const sens = Math.max(
      0.25,
      ch.id === 'kick'
        ? kickSensitivity
        : ch.id === 'snare'
          ? snareSensitivity
          : hitLedSensitivity,
    )
    const latched = now - (hitLatch[ch.id] ?? 0) < HIT_LED_LATCH_MS
    const level = channelLevel(ch.id, reactive)
    out[ch.id] = latched ? 1 : Math.min(0.95, level * 0.9 * sens)
  }
  return out
}
