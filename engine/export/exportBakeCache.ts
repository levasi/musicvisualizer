import type { AudioReactiveState } from '~/types/visualizer'
import type { SpectrumBandPulses } from '~/features/audio/spectrumBandHits'

export interface BakedAudioFrame {
  reactive: AudioReactiveState
  frequencyData: Uint8Array
  /** Time-domain samples for waveform layers (optional for older bake caches). */
  waveformData?: Uint8Array
  /** Stereo left time-domain samples for Stereo Trace (falls back to waveformData). */
  waveformDataL?: Uint8Array
  /** Stereo right time-domain samples for Stereo Trace (falls back to waveformDataL). */
  waveformDataR?: Uint8Array
  /**
   * Band hit pulses, detected in order at bake time on song time. Rendering reads these
   * so exported frames hit the same way whatever order or speed they're rendered in.
   */
  bandPulses?: SpectrumBandPulses
}

export interface BakedAudioExport {
  frames: BakedAudioFrame[]
  sampleRate: number
  fftSize: number
}

const cache = new Map<string, BakedAudioExport>()

export function setExportBake(id: string, data: BakedAudioExport): void {
  cache.set(id, data)
}

export function getExportBake(id: string): BakedAudioExport | undefined {
  return cache.get(id)
}

export function clearExportBake(id: string): void {
  cache.delete(id)
}
