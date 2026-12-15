'use client'

import { useCallback, useEffect, useRef } from 'react'
import {
  analyzeAudioFrame,
  BeatDetector,
  createEmptyReactive,
  IsolatedOnsetDetector,
  smoothReactive,
} from '@/features/audio/audioAnalysis'
import { fuseAudioReactive } from '@/features/audio/combinedAudioFusion'
import { EssentiaClient } from '@/features/audio/essentiaClient'
import type { EssentiaStatus } from '@/types/audioMir'
import type { AudioReactiveState, FrequencyBands } from '@/types/visualizer'

type ReactiveOption = boolean | (() => boolean)
type NumberOption = number | (() => number)

function resolveBool(source: ReactiveOption | undefined, fallback: boolean): boolean {
  if (source === undefined) return fallback
  return typeof source === 'function' ? source() : source
}

function resolveNumber(source: NumberOption | undefined, fallback: number): number {
  if (source === undefined) return fallback
  return typeof source === 'function' ? source() : source
}

/**
 * Dual-layer audio reactivity: Web Audio (real-time) + Essentia.js MIR (worker, throttled).
 */
export function useAudioReactive(options?: {
  fftSize?: number
  smoothing?: NumberOption
  essentiaEnabled?: ReactiveOption
  essentiaAnalysisHz?: NumberOption
  kickSensitivity?: NumberOption
  kickFrequencyHz?: NumberOption
  kickBandHalfWidthHz?: NumberOption
  snareSensitivity?: NumberOption
  snareFrequencyHz?: NumberOption
  snareBandHalfWidthHz?: NumberOption
}) {
  const fftSize = options?.fftSize ?? 2048
  const beatDetectorRef = useRef(new BeatDetector())
  const snareDetectorRef = useRef(new IsolatedOnsetDetector())
  const prevWaveformRef = useRef(new Float32Array(fftSize))
  const essentiaRef = useRef<EssentiaClient | null>(
    typeof window !== 'undefined' ? new EssentiaClient() : null,
  )

  const reactiveRef = useRef<AudioReactiveState>(createEmptyReactive())
  const smoothedRef = useRef<AudioReactiveState>(createEmptyReactive())
  const bandsRef = useRef<FrequencyBands>({ volume: 0, bass: 0, mids: 0, treble: 0 })
  const essentiaStatusRef = useRef<EssentiaStatus>('off')

  const getSmoothingFactor = useCallback((): number => {
    const s = resolveNumber(options?.smoothing, 0.72)
    return Math.max(0, Math.min(0.95, s))
  }, [options?.smoothing])

  const syncEssentiaConfig = useCallback(() => {
    const essentia = essentiaRef.current
    if (!essentia) return
    const enabled = resolveBool(options?.essentiaEnabled, true)
    const hz = resolveNumber(options?.essentiaAnalysisHz, 10)
    essentia.setAnalysisRateHz(hz)
    essentia.setEnabled(enabled)
    essentiaStatusRef.current = essentia.status.value
  }, [options?.essentiaAnalysisHz, options?.essentiaEnabled])

  useEffect(() => {
    if (typeof window === 'undefined') return
    syncEssentiaConfig()
  }, [syncEssentiaConfig])

  const sample = useCallback(
    (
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
    ) => {
      if (prevWaveformRef.current.length !== waveformData.length) {
        prevWaveformRef.current = new Float32Array(waveformData.length)
      }

      const { bands: rawBands, reactive: rawRealtime } = analyzeAudioFrame(
        frequencyData,
        waveformData,
        { sampleRate, fftSize: analyserFftSize },
        prevWaveformRef.current,
        beatDetectorRef.current,
        snareDetectorRef.current,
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

      const essentia = essentiaRef.current
      // Load Essentia's worker + WASM only once real sound is flowing (silence/paused = 0).
      if (essentia && rawRealtime.volume > 0.01) essentia.start()
      if (essentia && essentia.status.value === 'ready') {
        essentia.pushSamples(() => floatWaveform ?? null, sampleRate, songTimeSec)
      }

      const mirWeight = essentia?.fusionWeight() ?? 0
      const raw = fuseAudioReactive(rawRealtime, essentia?.mapped.value ?? null, mirWeight)

      bandsRef.current = rawBands
      reactiveRef.current = raw
      smoothedRef.current = smoothReactive(smoothedRef.current, raw, getSmoothingFactor())
    },
    [getSmoothingFactor],
  )

  const reset = useCallback(() => {
    beatDetectorRef.current.reset()
    snareDetectorRef.current.reset()
    const essentia = essentiaRef.current
    essentia?.setEnabled(false)
    essentia?.setEnabled(resolveBool(options?.essentiaEnabled, true))
    reactiveRef.current = createEmptyReactive()
    smoothedRef.current = createEmptyReactive()
    bandsRef.current = { volume: 0, bass: 0, mids: 0, treble: 0 }
  }, [options?.essentiaEnabled])

  useEffect(() => {
    return () => {
      essentiaRef.current?.dispose()
    }
  }, [])

  return {
    get reactive() {
      return reactiveRef.current
    },
    get smoothed() {
      return smoothedRef.current
    },
    get bands() {
      return bandsRef.current
    },
    get essentiaStatus() {
      return essentiaStatusRef.current
    },
    sample,
    reset,
    getBass: () => smoothedRef.current.bass,
    getMid: () => smoothedRef.current.mids,
    getTreble: () => smoothedRef.current.treble,
    getBeatPulse: () => smoothedRef.current.beatPulse,
    getSmoothedVolume: () => smoothedRef.current.envelopes.master,
  }
}
