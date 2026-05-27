import {
  analyzeAudioFrame,
  BeatDetector,
  createEmptyReactive,
  IsolatedOnsetDetector,
  smoothReactive,
} from '~/utils/audioAnalysis'
import { fuseAudioReactive } from '~/utils/combinedAudioFusion'
import { EssentiaClient } from '~/utils/essentiaClient'
import {
  computeLedLevels,
  detectChannelHit,
  HIT_LED_CHANNELS,
} from '~/utils/hitLedState'
import type { EssentiaStatus } from '~/types/audioMir'
import type { AudioReactiveState, FrequencyBands } from '~/types/visualizer'

/**
 * Dual-layer audio reactivity: Web Audio (real-time) + Essentia.js MIR (worker, throttled).
 */
export function useAudioReactive(options?: {
  fftSize?: number
  smoothing?: Ref<number> | ComputedRef<number>
  essentiaEnabled?: Ref<boolean> | ComputedRef<boolean>
  essentiaAnalysisHz?: Ref<number> | ComputedRef<number>
  hitLedSensitivity?: Ref<number> | ComputedRef<number>
  kickSensitivity?: Ref<number> | ComputedRef<number>
  kickFrequencyHz?: Ref<number> | ComputedRef<number>
  kickBandHalfWidthHz?: Ref<number> | ComputedRef<number>
  snareSensitivity?: Ref<number> | ComputedRef<number>
  snareFrequencyHz?: Ref<number> | ComputedRef<number>
  snareBandHalfWidthHz?: Ref<number> | ComputedRef<number>
}) {
  const fftSize = options?.fftSize ?? 2048
  const beatDetector = new BeatDetector()
  const snareDetector = new IsolatedOnsetDetector()
  const prevWaveform = ref(new Float32Array(fftSize))
  const essentia = import.meta.client ? new EssentiaClient() : null

  const reactive = ref<AudioReactiveState>(createEmptyReactive())
  const prevReactive = ref<AudioReactiveState>(createEmptyReactive())
  const smoothed = ref<AudioReactiveState>(createEmptyReactive())
  const bands = ref<FrequencyBands>({ volume: 0, bass: 0, mids: 0, treble: 0 })
  const essentiaStatus = ref<EssentiaStatus>('off')
  const hitLatch = ref<Record<string, number>>({})
  const ledLevels = ref<Record<string, number>>({})

  function syncEssentiaConfig() {
    if (!essentia) return
    const enabled = options?.essentiaEnabled?.value ?? true
    const hz = options?.essentiaAnalysisHz?.value ?? 10
    essentia.setAnalysisRateHz(hz)
    essentia.setEnabled(enabled)
    essentiaStatus.value = essentia.status.value
  }

  if (import.meta.client) {
    syncEssentiaConfig()
    watch(
      () => [options?.essentiaEnabled?.value, options?.essentiaAnalysisHz?.value] as const,
      () => syncEssentiaConfig(),
    )
    watch(
      () => essentia?.status.value,
      (s) => { if (s) essentiaStatus.value = s },
    )
  }

  function getSmoothingFactor(): number {
    const s = options?.smoothing?.value ?? 0.72
    return Math.max(0, Math.min(0.95, s))
  }

  function sample(
    frequencyData: Uint8Array,
    waveformData: Uint8Array,
    sampleRate: number,
    analyserFftSize: number,
    sensitivity = 1,
    kickSensitivity = 1,
    kickFrequencyHz: number | undefined = 60,
    kickBandHalfWidthHz: number | undefined = 25,
    snareSensitivity: number | undefined = 1,
    snareFrequencyHz: number | undefined = 220,
    snareBandHalfWidthHz: number | undefined = 100,
    bpmOverride = 0,
    songTimeSec = 0,
    floatWaveform?: Float32Array | null,
  ) {
    if (prevWaveform.value.length !== waveformData.length) {
      prevWaveform.value = new Float32Array(waveformData.length)
    }

    const { bands: rawBands, reactive: rawRealtime } = analyzeAudioFrame(
      frequencyData,
      waveformData,
      { sampleRate, fftSize: analyserFftSize },
      prevWaveform.value,
      beatDetector,
      snareDetector,
      sensitivity,
      kickSensitivity ?? 1,
      kickFrequencyHz ?? 60,
      kickBandHalfWidthHz ?? 25,
      snareSensitivity ?? 1,
      snareFrequencyHz ?? 220,
      snareBandHalfWidthHz ?? 100,
      bpmOverride ?? 0,
      songTimeSec,
    )

    if (essentia && essentia.status.value === 'ready') {
      essentia.pushSamples(
        () => floatWaveform ?? null,
        sampleRate,
        songTimeSec,
      )
    }

    const mirWeight = essentia?.fusionWeight() ?? 0
    const raw = fuseAudioReactive(rawRealtime, essentia?.mapped.value ?? null, mirWeight)

    const hitSens = options?.hitLedSensitivity?.value ?? 1
    const kickSens = options?.kickSensitivity?.value ?? 1
    const snareSens = options?.snareSensitivity?.value ?? 1
    const now = performance.now()
    for (const ch of HIT_LED_CHANNELS) {
      if (detectChannelHit(ch.id, raw, prevReactive.value, hitSens, kickSens, snareSens)) {
        hitLatch.value = { ...hitLatch.value, [ch.id]: now }
      }
    }
    prevReactive.value = { ...raw }

    bands.value = rawBands
    reactive.value = raw
    smoothed.value = smoothReactive(smoothed.value, raw, getSmoothingFactor())
    ledLevels.value = computeLedLevels(raw, hitLatch.value, now, hitSens, kickSens, snareSens)
  }

  function reset() {
    beatDetector.reset()
    snareDetector.reset()
    essentia?.setEnabled(false)
    essentia?.setEnabled(options?.essentiaEnabled?.value ?? true)
    prevReactive.value = createEmptyReactive()
    reactive.value = createEmptyReactive()
    smoothed.value = createEmptyReactive()
    bands.value = { volume: 0, bass: 0, mids: 0, treble: 0 }
    hitLatch.value = {}
    ledLevels.value = {}
  }

  onUnmounted(() => {
    essentia?.dispose()
  })

  return {
    reactive,
    smoothed,
    bands,
    essentiaStatus,
    ledLevels,
    sample,
    reset,
    getBass: () => smoothed.value.bass,
    getMid: () => smoothed.value.mids,
    getTreble: () => smoothed.value.treble,
    getBeatPulse: () => smoothed.value.beatPulse,
    getSmoothedVolume: () => smoothed.value.envelopes.master,
  }
}
