import { extractFrequencyBands, smoothBands } from '~/utils/frequencyBands'
import type { FrequencyBands } from '~/types/visualizer'

export interface AudioAnalyzerState {
  isPlaying: boolean
  isReady: boolean
  currentTime: number
  duration: number
  progress: number
}

/**
 * Web Audio API analyzer composable.
 *
 * Flow:
 * 1. User selects file → createObjectURL → HTMLAudioElement.src
 * 2. On first play: AudioContext.resume() (browser autoplay policy)
 * 3. createMediaElementSource(audio) → AnalyserNode → destination
 * 4. Each rAF frame: getByteFrequencyData + getByteTimeDomainData
 * 5. extractFrequencyBands() for bass/mids/treble/volume
 */
export function useAudioAnalyzer(options?: {
  fftSize?: number
  smoothing?: Ref<number> | ComputedRef<number>
}) {
  const fftSize = options?.fftSize ?? 2048

  const audioRef = ref<HTMLAudioElement | null>(null)
  const audioContext = shallowRef<AudioContext | null>(null)
  const analyser = shallowRef<AnalyserNode | null>(null)
  const sourceNode = shallowRef<MediaElementAudioSourceNode | null>(null)
  const gainNode = shallowRef<GainNode | null>(null)

  const playbackVolume = ref(1)
  const playbackMuted = ref(false)
  let volumeBeforeMute = 1

  const frequencyData = ref(new Uint8Array(fftSize / 2))
  const waveformData = ref(new Uint8Array(fftSize))
  const floatWaveformData = ref(new Float32Array(fftSize))
  const bands = ref<FrequencyBands>({ volume: 0, bass: 0, mids: 0, treble: 0 })
  const smoothedBands = ref<FrequencyBands>({ volume: 0, bass: 0, mids: 0, treble: 0 })

  const state = reactive<AudioAnalyzerState>({
    isPlaying: false,
    isReady: false,
    currentTime: 0,
    duration: 0,
    progress: 0,
  })

  let objectUrl: string | null = null
  let lastSourceFile: File | null = null
  let cachedAudioBlob: { blob: Blob; name: string } | null = null

  function getSmoothingFactor(): number {
    const s = options?.smoothing?.value ?? 0.75
    return Math.max(0, Math.min(0.95, s))
  }

  /**
   * Initialize Web Audio graph once per audio element.
   * Re-connecting the same element throws — we guard with sourceNode.
   */
  function initAudioGraph(audio: HTMLAudioElement) {
    // One MediaElementSourceNode per HTMLMediaElement for the lifetime of the page.
    if (sourceNode.value) return

    const ctx = new AudioContext()
    const analyserNode = ctx.createAnalyser()
    analyserNode.fftSize = fftSize
    analyserNode.smoothingTimeConstant = 0.8

    const gain = ctx.createGain()
    gain.gain.value = playbackMuted.value ? 0 : playbackVolume.value

    const source = ctx.createMediaElementSource(audio)
    // Analyser on a dry tap so mute/volume do not silence the visualizer.
    source.connect(analyserNode)
    source.connect(gain)
    gain.connect(ctx.destination)

    audioContext.value = ctx
    analyser.value = analyserNode
    gainNode.value = gain
    sourceNode.value = source

    frequencyData.value = new Uint8Array(analyserNode.frequencyBinCount)
    waveformData.value = new Uint8Array(analyserNode.fftSize)
  }

  async function ensureContextRunning() {
    const ctx = audioContext.value
    if (ctx?.state === 'suspended') {
      try {
        await ctx.resume()
      } catch {
        // Autoplay policy — resume on next user gesture
      }
    }
  }

  function sampleFrame(sensitivity = 1) {
    const node = analyser.value
    const ctx = audioContext.value
    if (!node || !ctx) return

    const freq = frequencyData.value
    const wave = waveformData.value
    node.getByteFrequencyData(freq)
    node.getByteTimeDomainData(wave)
    if (floatWaveformData.value.length !== node.fftSize) {
      floatWaveformData.value = new Float32Array(node.fftSize)
    }
    node.getFloatTimeDomainData(floatWaveformData.value)

    const raw = extractFrequencyBands(freq, ctx.sampleRate, node.fftSize, sensitivity)
    bands.value = raw
    smoothedBands.value = smoothBands(smoothedBands.value, raw, getSmoothingFactor())
  }

  function applyGainLevel() {
    const gain = gainNode.value
    const ctx = audioContext.value
    if (!gain || !ctx) return
    const level = playbackMuted.value ? 0 : playbackVolume.value
    gain.gain.setValueAtTime(level, ctx.currentTime)
  }

  function setPlaybackVolume(level: number) {
    const v = Math.max(0, Math.min(1, level))
    playbackVolume.value = v
    if (v > 0) playbackMuted.value = false
    applyGainLevel()
  }

  function setPlaybackMuted(muted: boolean) {
    if (muted === playbackMuted.value) return
    if (muted) {
      volumeBeforeMute = playbackVolume.value > 0 ? playbackVolume.value : 1
      playbackMuted.value = true
    } else {
      playbackMuted.value = false
      if (playbackVolume.value === 0) playbackVolume.value = volumeBeforeMute
    }
    applyGainLevel()
  }

  function togglePlaybackMute() {
    setPlaybackMuted(!playbackMuted.value)
  }

  function attachAudioElement(el: HTMLAudioElement) {
    audioRef.value = el

    el.addEventListener('loadedmetadata', () => {
      state.duration = el.duration || 0
      state.isReady = true
    })

    el.addEventListener('timeupdate', () => {
      state.currentTime = el.currentTime
      state.progress = state.duration > 0 ? el.currentTime / state.duration : 0
    })

    el.addEventListener('play', () => {
      state.isPlaying = true
    })

    el.addEventListener('pause', () => {
      state.isPlaying = false
    })

    el.addEventListener('ended', () => {
      state.isPlaying = false
    })
  }

  async function loadFromFile(file: File) {
    lastSourceFile = file
    cachedAudioBlob = { blob: file, name: file.name }
    if (objectUrl) URL.revokeObjectURL(objectUrl)
    objectUrl = URL.createObjectURL(file)
    await loadFromUrl(objectUrl)
  }

  async function loadFromUrl(url: string, options?: { cacheName?: string }): Promise<void> {
    const audio = audioRef.value
    if (!audio) {
      throw new Error('Audio element not attached')
    }

    audio.pause()
    state.isReady = false
    state.isPlaying = false
    state.currentTime = 0
    state.progress = 0

    // crossOrigin only for remote URLs — avoids CORS failures on bundled assets
    if (/^https?:\/\//i.test(url)) {
      audio.crossOrigin = 'anonymous'
    } else {
      audio.removeAttribute('crossorigin')
    }

    await new Promise<void>((resolve, reject) => {
      const onReady = () => {
        cleanup()
        state.duration = audio.duration || 0
        state.isReady = true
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

      audio.addEventListener('loadedmetadata', onReady, { once: true })
      audio.addEventListener('canplaythrough', onReady, { once: true })
      audio.addEventListener('error', onError, { once: true })
      audio.src = url
      audio.load()
    })

    if (lastSourceFile || url.startsWith('blob:')) return

    try {
      const res = await fetch(url)
      if (!res.ok) return
      const blob = await res.blob()
      const name = options?.cacheName
        ?? url.split('/').pop()?.split('?')[0]
        ?? 'audio'
      cachedAudioBlob = { blob, name }
    } catch {
      cachedAudioBlob = null
    }
  }

  async function play() {
    const audio = audioRef.value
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
      state.isReady = true
      state.duration = audio.duration || 0
    }

    if (!sourceNode.value) {
      initAudioGraph(audio)
    }
    await ensureContextRunning()
    try {
      await audio.play()
    } catch (err) {
      console.warn('[audio] play() blocked or failed:', err)
      throw err
    }
  }

  function pause() {
    audioRef.value?.pause()
  }

  function restart() {
    const audio = audioRef.value
    if (!audio) return
    audio.currentTime = 0
    play()
  }

  function seek(ratio: number) {
    const audio = audioRef.value
    if (!audio || !state.duration) return
    const prev = audio.currentTime
    audio.currentTime = Math.max(0, Math.min(state.duration, ratio * state.duration))
    if (audio.currentTime < prev - 0.05) {
      state.currentTime = audio.currentTime
      state.progress = state.duration > 0 ? audio.currentTime / state.duration : 0
    }
  }

  async function getAudioBlob(): Promise<{ blob: Blob; name: string } | null> {
    if (lastSourceFile) {
      return { blob: lastSourceFile, name: lastSourceFile.name }
    }
    if (cachedAudioBlob) return cachedAudioBlob
    const audio = audioRef.value
    if (!audio?.src || audio.src.startsWith('blob:')) return null
    try {
      const res = await fetch(audio.src)
      if (!res.ok) return null
      const blob = await res.blob()
      const name = audio.src.split('/').pop()?.split('?')[0] || 'audio'
      cachedAudioBlob = { blob, name }
      return cachedAudioBlob
    } catch {
      return null
    }
  }

  function dispose() {
    pause()
    lastSourceFile = null
    cachedAudioBlob = null
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl)
      objectUrl = null
    }
    audioContext.value?.close().catch(() => {})
    audioContext.value = null
    analyser.value = null
    sourceNode.value = null
    gainNode.value = null
  }

  onUnmounted(dispose)

  return {
    audioRef,
    audioContext,
    analyser,
    frequencyData,
    waveformData,
    floatWaveformData,
    bands,
    smoothedBands,
    state,
    attachAudioElement,
    loadFromFile,
    loadFromUrl,
    play,
    pause,
    restart,
    seek,
    sampleFrame,
    getAudioBlob,
    playbackVolume,
    playbackMuted,
    setPlaybackVolume,
    setPlaybackMuted,
    togglePlaybackMute,
    dispose,
  }
}
