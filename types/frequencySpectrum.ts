export interface FrequencySpectrumFrame {
  data: Uint8Array
  sampleRate: number
  fftSize: number
  isActive: boolean
}

/** User-defined band on the frequency spectrum graph. */
export interface SpectrumFrequencyBand {
  id: string
  name: string
  centerHz: number
  /** Per-band energy multiplier for hit detection and visualization (default 1). */
  sensitivity: number
}
