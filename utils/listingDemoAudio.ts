import {
  analyzeAudioFrame,
  BeatDetector,
  createEmptyReactive,
  IsolatedOnsetDetector,
  smoothReactive,
} from '@/utils/audioAnalysis'
import { DEFAULT_TRACK_URL } from '@/utils/defaultTracks'
import type { AudioReactiveState, VisualizerSettings } from '@/types/visualizer'
import { PREVIEW_FFT_SIZE } from '@/utils/syntheticPreviewAudio'

/** Shared muted demo track for template listing hover previews. */
class ListingDemoAudio {
  private readonly audio = new Audio(DEFAULT_TRACK_URL)
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private initPromise: Promise<void> | null = null
  private readonly freqData = new Uint8Array(PREVIEW_FFT_SIZE / 2)
  private readonly waveData = new Uint8Array(PREVIEW_FFT_SIZE)
  private readonly prevWave = new Float32Array(PREVIEW_FFT_SIZE)
  private readonly beatDetector = new BeatDetector()
  private readonly snareDetector = new IsolatedOnsetDetector()
  private smoothed = createEmptyReactive()
  private playing = false

  constructor() {
    this.audio.loop = true
    this.audio.preload = 'auto'
    this.audio.crossOrigin = 'anonymous'
    // Keep volume up so MediaElementSource feeds the analyser; output is silenced via gain node.
    this.audio.volume = 1
  }

  private async init() {
    await new Promise<void>((resolve, reject) => {
      const onReady = () => resolve()
      const onError = () => reject(new Error('Failed to load listing demo audio'))
      this.audio.addEventListener('canplaythrough', onReady, { once: true })
      this.audio.addEventListener('error', onError, { once: true })
      this.audio.load()
    })

    const ctx = new AudioContext()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = PREVIEW_FFT_SIZE
    analyser.smoothingTimeConstant = 0.75

    const gain = ctx.createGain()
    gain.gain.value = 0

    const source = ctx.createMediaElementSource(this.audio)
    source.connect(analyser)
    source.connect(gain)
    gain.connect(ctx.destination)

    this.ctx = ctx
    this.analyser = analyser
  }

  /** Start playback — call from a pointer/mouse enter handler (user gesture). */
  play() {
    if (!this.initPromise) {
      this.initPromise = this.init()
    }

    void this.initPromise.then(async () => {
      if (this.playing && !this.audio.paused) return
      if (this.ctx?.state === 'suspended') {
        await this.ctx.resume()
      }
      try {
        await this.audio.play()
        this.playing = true
      } catch {
        this.playing = false
      }
    })
  }

  pause() {
    if (!this.playing) return
    this.audio.pause()
    this.playing = false
  }

  sample(settings: VisualizerSettings): {
    audio: AudioReactiveState
    frequencyData: Uint8Array
    sampleRate: number
    fftSize: number
  } | null {
    const ctx = this.ctx
    const analyser = this.analyser
    if (!ctx || !analyser || !this.playing || this.audio.paused) return null

    analyser.getByteFrequencyData(this.freqData)
    analyser.getByteTimeDomainData(this.waveData)

    const { reactive: raw } = analyzeAudioFrame(
      this.freqData,
      this.waveData,
      { sampleRate: ctx.sampleRate, fftSize: PREVIEW_FFT_SIZE },
      this.prevWave,
      this.beatDetector,
      this.snareDetector,
      settings.sensitivity,
      settings.kickSensitivity,
      settings.kickFrequencyHz,
      settings.kickBandHalfWidthHz,
      settings.snareSensitivity,
      settings.snareFrequencyHz,
      settings.snareBandHalfWidthHz,
      settings.projectBpm,
      this.audio.currentTime,
    )

    this.smoothed = smoothReactive(this.smoothed, raw, settings.smoothing ?? 0.75)
    const time = this.audio.currentTime

    return {
      audio: {
        ...this.smoothed,
        intensity: Math.min(1, this.smoothed.intensity * settings.intensity),
        time,
      },
      frequencyData: new Uint8Array(this.freqData),
      sampleRate: ctx.sampleRate,
      fftSize: PREVIEW_FFT_SIZE,
    }
  }
}

let listingDemoAudio: ListingDemoAudio | null = null

export function getListingDemoAudio() {
  if (!listingDemoAudio) {
    listingDemoAudio = new ListingDemoAudio()
  }
  return listingDemoAudio
}
