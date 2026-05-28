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
}
