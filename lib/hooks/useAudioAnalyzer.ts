'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { extractFrequencyBands, smoothBands } from '@/features/audio/frequencyBands'
import type { FrequencyBands } from '@/types/visualizer'
import type { DetailSpectrumFrame } from '@/types/frequencySpectrum'
import { ANALYSER_MAX_DB, ANALYSER_MIN_DB, ANALYSER_SMOOTHING } from '@/features/audio/frequencySpectrum'

/**
 * FFT size of the display-only analyser behind the frequency graph: ~2.7–2.9 Hz per bin
 * at 44.1/48 kHz, so individual low notes are visible. Hit detection keeps the small,
 * fast analyser — a 16384-sample window reacts too slowly (~350 ms) for transients.
 */
export const DETAIL_SPECTRUM_FFT_SIZE = 16384
const DETAIL_SPECTRUM_SMOOTHING = 0.6

export interface AudioAnalyzerState {
  isPlaying: boolean
  isReady: boolean
  currentTime: number
  duration: number
  progress: number
}

type SmoothingSource = number | (() => number)

function resolveSmoothing(source: SmoothingSource | undefined): number {
  if (source === undefined) return 0.75
  return typeof source === 'function' ? source() : source
}

/**
 * Web Audio API analyzer hook.
 */
export function useAudioAnalyzer(options?: {
  fftSize?: number
  smoothing?: SmoothingSource
  /** When false, skip ChannelSplitter + L/R analysers (mono waveform mirrored). */
  enableStereo?: boolean | (() => boolean)
}) {
  const fftSize = options?.fftSize ?? 2048
  const smoothingOption = options?.smoothing
  const enableStereoOption = options?.enableStereo

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const analyserLRef = useRef<AnalyserNode | null>(null)
  const analyserRRef = useRef<AnalyserNode | null>(null)
  const detailAnalyserRef = useRef<AnalyserNode | null>(null)
  const detailDbRef = useRef<Float32Array<ArrayBuffer> | null>(null)
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null)
  const gainNodeRef = useRef<GainNode | null>(null)

  const [playbackVolume, setPlaybackVolumeState] = useState(1)
  const [playbackMuted, setPlaybackMutedState] = useState(false)
  const [loopEnabled, setLoopEnabledState] = useState(false)
  const volumeBeforeMuteRef = useRef(1)

  // Time-domain bytes: 128 is silence. The audio graph (and these buffers' live data) is only
  // built on first play — creating an AudioContext is expensive and blocks page load.
  const frequencyDataRef = useRef(new Uint8Array(fftSize / 2))
  const waveformDataRef = useRef(new Uint8Array(fftSize).fill(128))
  const waveformDataLRef = useRef(new Uint8Array(fftSize).fill(128))
  const waveformDataRRef = useRef(new Uint8Array(fftSize).fill(128))
  const floatWaveformDataRef = useRef(new Float32Array(fftSize))
  const bandsRef = useRef<FrequencyBands>({ volume: 0, bass: 0, mids: 0, treble: 0 })
  const smoothedBandsRef = useRef<FrequencyBands>({ volume: 0, bass: 0, mids: 0, treble: 0 })

  const [state, setState] = useState<AudioAnalyzerState>({
    isPlaying: false,
    isReady: false,
    currentTime: 0,
    duration: 0,
    progress: 0,
  })

  const objectUrlRef = useRef<string | null>(null)
  const lastSourceFileRef = useRef<File | null>(null)
  const cachedAudioBlobRef = useRef<{ blob: Blob; name: string } | null>(null)
  const loadedUrlRef = useRef<string | null>(null)
  const playbackSyncRafRef = useRef<number | null>(null)
  const resumeAfterScrubRef = useRef(false)
  const scrubbingRef = useRef(false)
  const pendingPlaybackRef = useRef({
    currentTime: 0,
    duration: 0,
    progress: 0,
  })

  const schedulePlaybackStateSync = useCallback(() => {
    if (playbackSyncRafRef.current != null) return
    playbackSyncRafRef.current = requestAnimationFrame(() => {
      playbackSyncRafRef.current = null
      const { currentTime, duration, progress } = pendingPlaybackRef.current
      setState((prev) => {
        if (
          Math.abs(prev.currentTime - currentTime) < 0.05 &&
          prev.duration === duration
        ) {
          return prev
        }
        return { ...prev, currentTime, duration, progress }
      })
    })
  }, [])

  const getSmoothingFactor = useCallback((): number => {
    const s = resolveSmoothing(smoothingOption)
    return Math.max(0, Math.min(0.95, s))
  }, [smoothingOption])

  const resolveEnableStereo = useCallback((): boolean => {
    if (enableStereoOption === undefined) return true
    return typeof enableStereoOption === 'function'
      ? enableStereoOption()
      : enableStereoOption
  }, [enableStereoOption])

  const initAudioGraph = useCallback(
    (audio: HTMLAudioElement) => {
      if (sourceNodeRef.current) return

      const ctx = new AudioContext()
      const analyserNode = ctx.createAnalyser()
      analyserNode.fftSize = fftSize
      analyserNode.smoothingTimeConstant = ANALYSER_SMOOTHING
      analyserNode.minDecibels = ANALYSER_MIN_DB
      analyserNode.maxDecibels = ANALYSER_MAX_DB

      const gain = ctx.createGain()
      gain.gain.value = playbackMuted ? 0 : playbackVolume

      const source = ctx.createMediaElementSource(audio)
      source.connect(analyserNode)
      source.connect(gain)
      gain.connect(ctx.destination)

      const detailAnalyser = ctx.createAnalyser()
      detailAnalyser.fftSize = DETAIL_SPECTRUM_FFT_SIZE
      detailAnalyser.smoothingTimeConstant = DETAIL_SPECTRUM_SMOOTHING
      detailAnalyser.minDecibels = ANALYSER_MIN_DB
      detailAnalyser.maxDecibels = ANALYSER_MAX_DB
      source.connect(detailAnalyser)

      let analyserL: AnalyserNode | null = null
      let analyserR: AnalyserNode | null = null
      if (resolveEnableStereo()) {
        analyserL = ctx.createAnalyser()
        analyserL.fftSize = fftSize
        analyserL.smoothingTimeConstant = ANALYSER_SMOOTHING
        analyserR = ctx.createAnalyser()
        analyserR.fftSize = fftSize
        analyserR.smoothingTimeConstant = ANALYSER_SMOOTHING
        const splitter = ctx.createChannelSplitter(2)
        source.connect(splitter)
        splitter.connect(analyserL, 0)
        splitter.connect(analyserR, 1)
      }

      audioContextRef.current = ctx
      analyserRef.current = analyserNode
      analyserLRef.current = analyserL
      analyserRRef.current = analyserR
      detailAnalyserRef.current = detailAnalyser
      detailDbRef.current = new Float32Array(detailAnalyser.frequencyBinCount)
      gainNodeRef.current = gain
      sourceNodeRef.current = source

      frequencyDataRef.current = new Uint8Array(analyserNode.frequencyBinCount)
      waveformDataRef.current = new Uint8Array(analyserNode.fftSize)
      waveformDataLRef.current = new Uint8Array(analyserNode.fftSize)
      waveformDataRRef.current = new Uint8Array(analyserNode.fftSize)
    },
    [fftSize, playbackMuted, playbackVolume, resolveEnableStereo],
  )

  const ensureContextRunning = useCallback(async () => {
    const ctx = audioContextRef.current
    if (ctx?.state === 'suspended') {
      try {
        await ctx.resume()
      } catch {
        // Autoplay policy — resume on next user gesture
      }
    }
  }, [])

  const sampleFrame = useCallback(
    (sensitivity = 1) => {
      const node = analyserRef.current
      const ctx = audioContextRef.current
      if (!node || !ctx) return

      const freq = frequencyDataRef.current
      const wave = waveformDataRef.current
      node.getByteFrequencyData(freq)
      node.getByteTimeDomainData(wave)
      if (floatWaveformDataRef.current.length !== node.fftSize) {
        floatWaveformDataRef.current = new Float32Array(node.fftSize)
      }
      node.getFloatTimeDomainData(floatWaveformDataRef.current)

      const leftNode = analyserLRef.current
      const rightNode = analyserRRef.current
      if (leftNode) {
        if (waveformDataLRef.current.length !== leftNode.fftSize) {
          waveformDataLRef.current = new Uint8Array(leftNode.fftSize)
        }
        leftNode.getByteTimeDomainData(waveformDataLRef.current)
      } else {
        waveformDataLRef.current.set(wave)
      }
      if (rightNode) {
        if (waveformDataRRef.current.length !== rightNode.fftSize) {
          waveformDataRRef.current = new Uint8Array(rightNode.fftSize)
        }
        rightNode.getByteTimeDomainData(waveformDataRRef.current)
      } else {
        waveformDataRRef.current.set(waveformDataLRef.current)
      }

      const raw = extractFrequencyBands(freq, ctx.sampleRate, node.fftSize, sensitivity)
      bandsRef.current = raw
      smoothedBandsRef.current = smoothBands(
        smoothedBandsRef.current,
        raw,
        getSmoothingFactor(),
      )
    },
    [getSmoothingFactor],
  )

  /** Reads the high-resolution display spectrum (runs a 16k FFT; call only when drawing it). */
  const sampleDetailSpectrum = useCallback((): DetailSpectrumFrame | null => {
    const node = detailAnalyserRef.current
    const ctx = audioContextRef.current
    const db = detailDbRef.current
    if (!node || !ctx || !db) return null
    node.getFloatFrequencyData(db)
    return {
      db,
      sampleRate: ctx.sampleRate,
      fftSize: node.fftSize,
      minDb: node.minDecibels,
      maxDb: node.maxDecibels,
    }
  }, [])

  const applyGainLevel = useCallback(() => {
    const gain = gainNodeRef.current
    const ctx = audioContextRef.current
    if (!gain || !ctx) return
    const level = playbackMuted ? 0 : playbackVolume
    gain.gain.setValueAtTime(level, ctx.currentTime)
  }, [playbackMuted, playbackVolume])

  const setPlaybackVolume = useCallback(
    (level: number) => {
      const v = Math.max(0, Math.min(1, level))
      setPlaybackVolumeState(v)
      if (v > 0) setPlaybackMutedState(false)
      const gain = gainNodeRef.current
      const ctx = audioContextRef.current
      if (gain && ctx) {
        gain.gain.setValueAtTime(v, ctx.currentTime)
      }
    },
    [],
  )

  const setPlaybackMuted = useCallback((muted: boolean) => {
    setPlaybackMutedState((prev) => {
      if (muted === prev) return prev
      if (muted) {
        volumeBeforeMuteRef.current = playbackVolume > 0 ? playbackVolume : 1
      } else {
        setPlaybackVolumeState((vol) => (vol === 0 ? volumeBeforeMuteRef.current : vol))
      }
      return muted
    })
  }, [playbackVolume])

  useEffect(() => {
    applyGainLevel()
  }, [applyGainLevel, playbackMuted, playbackVolume])

  const togglePlaybackMute = useCallback(() => {
    setPlaybackMuted(!playbackMuted)
  }, [playbackMuted, setPlaybackMuted])

  const applyLoopToAudio = useCallback((enabled: boolean) => {
    const audio = audioRef.current
    if (audio) audio.loop = enabled
  }, [])

  const setLoopEnabled = useCallback(
    (enabled: boolean) => {
      setLoopEnabledState(enabled)
      applyLoopToAudio(enabled)
    },
    [applyLoopToAudio],
  )

  const toggleLoop = useCallback(() => {
    setLoopEnabledState((prev) => {
      const next = !prev
      applyLoopToAudio(next)
      return next
    })
  }, [applyLoopToAudio])

  const listenersCleanupRef = useRef<(() => void) | null>(null)

  const attachAudioElement = useCallback((el: HTMLAudioElement) => {
    if (audioRef.current === el && listenersCleanupRef.current) return

    listenersCleanupRef.current?.()
    audioRef.current = el
    el.loop = loopEnabled

    const onLoadedMetadata = () => {
      setState((prev) => ({
        ...prev,
        duration: el.duration || 0,
        isReady: true,
      }))
    }

    const onTimeupdate = () => {
      const currentTime = el.currentTime
      const duration = el.duration || 0
      pendingPlaybackRef.current = {
        currentTime,
        duration,
        progress: duration > 0 ? currentTime / duration : 0,
      }
      schedulePlaybackStateSync()
    }

    const onPlay = () => {
      setState((prev) => (prev.isPlaying ? prev : { ...prev, isPlaying: true }))
    }

    const onPause = () => {
      setState((prev) => (!prev.isPlaying ? prev : { ...prev, isPlaying: false }))
    }

    const onEnded = () => {
      setState((prev) => (!prev.isPlaying ? prev : { ...prev, isPlaying: false }))
    }

    el.addEventListener('loadedmetadata', onLoadedMetadata)
    el.addEventListener('timeupdate', onTimeupdate)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('ended', onEnded)

    listenersCleanupRef.current = () => {
      el.removeEventListener('loadedmetadata', onLoadedMetadata)
      el.removeEventListener('timeupdate', onTimeupdate)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('ended', onEnded)
    }

    if (el.readyState >= HTMLMediaElement.HAVE_METADATA) {
      onLoadedMetadata()
    }
  }, [initAudioGraph, loopEnabled, schedulePlaybackStateSync])

  useEffect(() => {
    applyLoopToAudio(loopEnabled)
  }, [applyLoopToAudio, loopEnabled])

  const waitForAudioElement = useCallback(async (timeoutMs = 5000) => {
    const deadline = Date.now() + timeoutMs
    while (!audioRef.current && Date.now() < deadline) {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 16)
      })
    }
    return audioRef.current
  }, [])

  const cacheAudioFromUrl = useCallback(
    async (url: string, name?: string): Promise<boolean> => {
      try {
        const res = await fetch(url)
        if (!res.ok) return false
        const blob = await res.blob()
        const resolvedName =
          name ??
          lastSourceFileRef.current?.name ??
          url.split('/').pop()?.split('?')[0] ??
          'audio'
        cachedAudioBlobRef.current = { blob, name: resolvedName }
        return true
      } catch {
        return false
      }
    },
    [],
  )

  const loadFromUrl = useCallback(
    async (url: string, loadOptions?: { cacheName?: string }): Promise<void> => {
      const audio = audioRef.current ?? (await waitForAudioElement())
      if (!audio) {
        throw new Error('Audio element not attached')
      }

      if (
        loadedUrlRef.current === url &&
        audio.src &&
        audio.readyState >= HTMLMediaElement.HAVE_METADATA &&
        (audio.src === url ||
          audio.src.endsWith(url) ||
          (typeof window !== 'undefined' &&
            audio.src === new URL(url, window.location.href).href))
      ) {
        setState((prev) => ({
          ...prev,
          duration: audio.duration || prev.duration,
          isReady: true,
        }))
        return
      }

      loadedUrlRef.current = url
      if (!url.startsWith('blob:')) {
        lastSourceFileRef.current = null
      }

      audio.pause()
      setState((prev) => ({
        ...prev,
        isReady: false,
        isPlaying: false,
        currentTime: 0,
        progress: 0,
      }))

      if (/^https?:\/\//i.test(url)) {
        audio.crossOrigin = 'anonymous'
      } else {
        audio.removeAttribute('crossorigin')
      }

      await new Promise<void>((resolve, reject) => {
        const onReady = () => {
          cleanup()
          setState((prev) => ({
            ...prev,
            duration: audio.duration || 0,
            isReady: true,
          }))
          resolve()
        }
        const onError = () => {
          cleanup()
          reject(new Error(`Failed to load audio: ${url}`))
        }
        const cleanup = () => {
          audio.removeEventListener('loadedmetadata', onReady)
          audio.removeEventListener('canplaythrough', onReady)
          audio.removeEventListener('error', onError)
        }

        // Metadata is enough to play; avoid waiting on full canplaythrough for large demos.
        audio.addEventListener('loadedmetadata', onReady, { once: true })
        audio.addEventListener('error', onError, { once: true })
        audio.src = url
        audio.load()
      })

      // Remember a display name for later caching; don't overwrite a real file blob.
      if (loadOptions?.cacheName && !(cachedAudioBlobRef.current && cachedAudioBlobRef.current.blob.size > 0)) {
        cachedAudioBlobRef.current = {
          blob: new Blob(),
          name: loadOptions.cacheName,
        }
      }
    },
    [waitForAudioElement, initAudioGraph],
  )

  const loadFromFile = useCallback(
    async (file: File) => {
      lastSourceFileRef.current = file
      loadedUrlRef.current = null
      cachedAudioBlobRef.current = { blob: file, name: file.name }
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = URL.createObjectURL(file)
      await loadFromUrl(objectUrlRef.current, { cacheName: file.name })
    },
    [loadFromUrl],
  )

  const play = useCallback(async () => {
    const audio = audioRef.current
    if (!audio) return

    if (!state.isReady) {
      await new Promise<void>((resolve) => {
        const done = () => {
          audio.removeEventListener('loadedmetadata', done)
          audio.removeEventListener('canplaythrough', done)
          resolve()
        }
        if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
          resolve()
          return
        }
        audio.addEventListener('loadedmetadata', done, { once: true })
        audio.addEventListener('canplaythrough', done, { once: true })
      })
      setState((prev) => ({
        ...prev,
        isReady: true,
        duration: audio.duration || 0,
      }))
    }

    if (!sourceNodeRef.current) {
      initAudioGraph(audio)
    }
    await ensureContextRunning()
    try {
      await audio.play()
    } catch (err) {
      console.warn('[audio] play() blocked or failed:', err)
      throw err
    }
  }, [ensureContextRunning, initAudioGraph, state.isReady])

  const pause = useCallback(() => {
    audioRef.current?.pause()
  }, [])

  const restart = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = 0
    void play()
  }, [play])

  const beginScrub = useCallback(() => {
    const audio = audioRef.current
    if (!audio || scrubbingRef.current) return
    scrubbingRef.current = true
    resumeAfterScrubRef.current = !audio.paused && !audio.ended
    audio.pause()
  }, [])

  const endScrub = useCallback(() => {
    if (!scrubbingRef.current) return
    scrubbingRef.current = false
    if (resumeAfterScrubRef.current) {
      resumeAfterScrubRef.current = false
      void play()
    }
  }, [play])

  const seek = useCallback((ratio: number) => {
    const audio = audioRef.current
    if (!audio || !state.duration) return
    const nextTime = Math.max(0, Math.min(state.duration, ratio * state.duration))
    audio.currentTime = nextTime
    pendingPlaybackRef.current = {
      currentTime: nextTime,
      duration: state.duration,
      progress: state.duration > 0 ? nextTime / state.duration : 0,
    }
    setState((s) => ({
      ...s,
      currentTime: nextTime,
      progress: s.duration > 0 ? nextTime / s.duration : 0,
    }))
  }, [state.duration])

  const getAudioBlob = useCallback(async (): Promise<{ blob: Blob; name: string } | null> => {
    if (lastSourceFileRef.current) {
      return { blob: lastSourceFileRef.current, name: lastSourceFileRef.current.name }
    }
    if (cachedAudioBlobRef.current && cachedAudioBlobRef.current.blob.size > 0) {
      return cachedAudioBlobRef.current
    }

    const audio = audioRef.current
    if (!audio?.src) return null

    const cached = await cacheAudioFromUrl(
      audio.src,
      cachedAudioBlobRef.current?.name,
    )
    return cached ? cachedAudioBlobRef.current : null
  }, [cacheAudioFromUrl])

  const clearLoadedAudio = useCallback(() => {
    pause()
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    lastSourceFileRef.current = null
    cachedAudioBlobRef.current = null
    loadedUrlRef.current = null
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
    bandsRef.current = { volume: 0, bass: 0, mids: 0, treble: 0 }
    smoothedBandsRef.current = { volume: 0, bass: 0, mids: 0, treble: 0 }
    setState({
      isPlaying: false,
      isReady: false,
      currentTime: 0,
      duration: 0,
      progress: 0,
    })
  }, [pause])

  const dispose = useCallback(() => {
    pause()
    if (playbackSyncRafRef.current != null) {
      cancelAnimationFrame(playbackSyncRafRef.current)
      playbackSyncRafRef.current = null
    }
    listenersCleanupRef.current?.()
    listenersCleanupRef.current = null
    audioRef.current = null
    loadedUrlRef.current = null
    lastSourceFileRef.current = null
    cachedAudioBlobRef.current = null
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
    audioContextRef.current?.close().catch(() => {})
    audioContextRef.current = null
    analyserRef.current = null
    analyserLRef.current = null
    analyserRRef.current = null
    detailAnalyserRef.current = null
    detailDbRef.current = null
    sourceNodeRef.current = null
    gainNodeRef.current = null
  }, [pause])

  return {
    audioRef,
    get audioContext() {
      return audioContextRef.current
    },
    get analyser() {
      return analyserRef.current
    },
    get frequencyData() {
      return frequencyDataRef.current
    },
    get waveformData() {
      return waveformDataRef.current
    },
    get waveformDataL() {
      return waveformDataLRef.current
    },
    get waveformDataR() {
      return waveformDataRRef.current
    },
    get floatWaveformData() {
      return floatWaveformDataRef.current
    },
    get bands() {
      return bandsRef.current
    },
    get smoothedBands() {
      return smoothedBandsRef.current
    },
    state,
    attachAudioElement,
    loadFromFile,
    loadFromUrl,
    play,
    pause,
    restart,
    seek,
    beginScrub,
    endScrub,
    sampleFrame,
    sampleDetailSpectrum,
    getAudioBlob,
    clearLoadedAudio,
    playbackVolume,
    playbackMuted,
    loopEnabled,
    setPlaybackVolume,
    setPlaybackMuted,
    togglePlaybackMute,
    setLoopEnabled,
    toggleLoop,
    dispose,
  }
}
