import type { EssentiaMirFrame, MirMappedSignals } from '~/types/audioMir'

/** Map Essentia MIR frame into semantic 0–1 signals for fusion (not for direct visuals). */
export function mapMirToSignals(mir: EssentiaMirFrame): MirMappedSignals {
  const kick = Math.min(1, mir.onsetStrength * 0.55 + mir.percussive * 0.45)
  const snare = Math.min(1, mir.spectralFlux * 0.4 + mir.percussive * 0.35 + (1 - mir.harmonic) * 0.25)
  const bass = Math.min(1, mir.loudness * 0.5 + (1 - mir.spectralCentroid) * 0.35 + mir.harmonic * 0.15)
  const hihat = Math.min(1, mir.spectralCentroid * 0.45 + mir.spectralRolloff * 0.35 + mir.spectralFlatness * 0.2)
  const vocals = Math.min(1, mir.chromaEnergy * 0.45 + mir.mfccEnergy * 0.35 + mir.harmonic * 0.2)
  const beat = Math.min(1, mir.beatConfidence * 0.6 + (1 - Math.abs((mir.barPhase % 0.25) * 4 - 0.5) * 2) * 0.4)
  const energy = Math.min(1, mir.loudness * 0.55 + mir.spectralFlux * 0.25 + mir.percussive * 0.2)
  const mood = Math.min(1, mir.spectralFlux * 0.35 + mir.percussive * 0.3 + (1 - mir.spectralFlatness) * 0.2 + mir.chromaEnergy * 0.15)

  return { kick, snare, bass, hihat, vocals, beat, energy, mood, bpm: mir.bpm, barPhase: mir.barPhase }
}
