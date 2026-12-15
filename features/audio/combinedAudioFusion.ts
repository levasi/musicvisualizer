import type { MirMappedSignals } from '~/types/audioMir'
import type { AudioReactiveState } from '~/types/visualizer'

function blend(rt: number, mir: number, weight: number, cap = 1) {
  return Math.min(cap, rt * (1 - weight) + mir * weight)
}

function reinforce(rt: number, mir: number, weight: number) {
  return Math.min(1, Math.max(rt, rt * (1 - weight) + mir * weight))
}

/**
 * Fuse Web Audio real-time analysis with Essentia MIR signals.
 * Essentia never drives visuals directly — only through mapped + smoothed state.
 */
export function fuseAudioReactive(
  realtime: AudioReactiveState,
  mir: MirMappedSignals | null,
  mirWeight: number,
): AudioReactiveState {
  if (!mir || mirWeight <= 0) {
    return {
      ...realtime,
      beat: realtime.beatPulse,
      energy: realtime.rms,
      mood: realtime.intensity * 0.85 + realtime.treble * 0.15,
      vocals: realtime.mids * 0.6 + realtime.treble * 0.2 + realtime.volume * 0.2,
    }
  }

  const w = Math.max(0, Math.min(0.85, mirWeight))
  const kick = reinforce(realtime.kick, mir.kick, w * 0.7)
  const snare = blend(realtime.snare, mir.snare, w * 0.55)
  const bass = blend(realtime.bass, mir.bass, w * 0.5)
  const hihat = blend(realtime.hihat, mir.hihat, w * 0.45)
  const beatPulse = reinforce(realtime.beatPulse, mir.beat, w * 0.65)
  const vocals = blend(
    realtime.mids * 0.55 + realtime.treble * 0.25 + realtime.volume * 0.2,
    mir.vocals,
    w * 0.5,
  )
  const energy = blend(realtime.rms, mir.energy, w * 0.45)
  const mood = blend(
    realtime.intensity * 0.7 + realtime.treble * 0.3,
    mir.mood,
    w * 0.4,
  )

  // Kick hits stay isolated to the user-defined Hz band (Web Audio only).
  const kickHit = realtime.kickHit
  const snareHit = realtime.snareHit

  return {
    ...realtime,
    kick,
    kickHit,
    snare,
    snareHit,
    bass,
    hihat,
    beatPulse,
    beat: beatPulse,
    vocals,
    energy,
    mood,
    intensity: Math.min(1, blend(realtime.intensity, energy, w * 0.35)),
    volume: blend(realtime.volume, energy, w * 0.25),
    bpmEstimate: realtime.bpmEstimate * (1 - w * 0.35) + mir.bpm * (w * 0.35),
    barPhase: realtime.barPhase * (1 - w * 0.4) + mir.barPhase * (w * 0.4),
  }
}
