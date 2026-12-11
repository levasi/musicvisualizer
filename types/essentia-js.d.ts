declare module 'essentia.js/dist/essentia-wasm.web.js' {
  export default function EssentiaWASM(options?: {
    locateFile?: (path: string, prefix: string) => string
  }): Promise<unknown>
}

declare module 'essentia.js/dist/essentia.js-core.es.js' {
  export default class Essentia {
    constructor(wasmModule: unknown)
    arrayToVector(inputArray: Float32Array | number[]): unknown
    vectorToArray(inputVector: unknown): Float32Array
    delete(inputVector: unknown): void
    Windowing(frame: unknown, normalized?: boolean, size?: number, type?: string): { frame: unknown }
    Spectrum(frame: unknown): { spectrum: unknown }
    Centroid(spectrum: unknown): { centroid: number }
    RollOff(spectrum: unknown, cutoff?: number, sampleRate?: number): { rollOff: number }
    Flatness(spectrum: unknown): { flatness: number }
    MFCC(spectrum: unknown, ...args: unknown[]): { mfcc: unknown }
    SpectralPeaks(spectrum: unknown, ...args: unknown[]): { frequencies: unknown, magnitudes: unknown }
    HPCP(frequencies: unknown, magnitudes: unknown, ...args: unknown[]): { hpcp: unknown }
    RMS(frame: unknown): { rms: number }
    RhythmExtractor2013(signal: unknown, ...args: unknown[]): {
      bpm: number
      confidence: number
      ticks: unknown
      estimates: unknown
      bpmIntervals: unknown
    }
  }
}
