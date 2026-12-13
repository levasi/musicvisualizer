/** High-resolution spectrum in dB, used only for drawing the frequency graph. */
export interface DetailSpectrumFrame {
  /** dB per bin (fftSize / 2 values), as returned by AnalyserNode.getFloatFrequencyData. */
  db: Float32Array
  sampleRate: number
  fftSize: number
  /** dB that maps to 0 on the graph. */
  minDb: number
  /** dB that maps to 1 on the graph. */
  maxDb: number
}

export interface FrequencySpectrumFrame {
  data: Uint8Array
  sampleRate: number
  fftSize: number
  isActive: boolean
  /**
   * Reads the high-resolution display spectrum. Called lazily, only by the graph,
   * so the large FFT runs only while the graph is drawing.
   */
  getDetail?: () => DetailSpectrumFrame | null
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
