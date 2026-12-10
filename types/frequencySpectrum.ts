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
  /** Log-scale half-width of the band window (fraction of the graph's log span). */
  halfWidthLog: number
  /** Minimum band energy (0–1) before a rise counts as a hit. */
  threshold: number
  /** How long a hit stays active before the band can re-trigger (ms). */
  holdMs: number
  /** Hex colour for the pill and graph highlight; empty uses the theme primary. */
  color: string
  /** Muted bands never hit. */
  muted: boolean
  /** When any band is soloed, only soloed bands hit. */
  solo: boolean
}
