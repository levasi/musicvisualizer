/** Raw normalized MIR features produced by the Essentia worker (0–1, smoothed). */
export interface EssentiaMirFrame {
  spectralCentroid: number
  spectralRolloff: number
  spectralFlatness: number
  spectralFlux: number
  mfccEnergy: number
  chromaEnergy: number
  onsetStrength: number
  loudness: number
  percussive: number
  harmonic: number
  bpm: number
  beatConfidence: number
  barPhase: number
}

/** Mapped semantic signals fed into the fusion layer (not used directly by shaders). */
export interface MirMappedSignals {
  kick: number
  snare: number
  bass: number
  hihat: number
  vocals: number
  beat: number
  energy: number
  mood: number
  bpm: number
  barPhase: number
}

export type EssentiaStatus = 'off' | 'loading' | 'ready' | 'error'

export interface EssentiaWorkerOutMessage {
  type: 'ready' | 'features' | 'error'
  features?: EssentiaMirFrame
  message?: string
}

export interface EssentiaWorkerInMessage {
  type: 'init' | 'analyze' | 'dispose'
  wasmUrl?: string
  samples?: Float32Array
  sampleRate?: number
  songTime?: number
}
