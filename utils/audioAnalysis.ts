import type { AudioReactiveState, FrequencyBands } from '~/types/visualizer'
import { resolveKickIsolatedBand } from '~/utils/kickFrequency'
import { resolveSnareIsolatedBand } from '~/utils/snareFrequency'

export interface AudioAnalysisContext {
  sampleRate: number
  fftSize: number
}

const EMPTY_REACTIVE: AudioReactiveState = {
  volume: 0,
  bass: 0,
  mids: 0,
  treble: 0,
  kick: 0,
  kickHit: false,
  snare: 0,
  snareHit: false,
  hihat: 0,
  vocals: 0,
  beat: 0,
  energy: 0,
  mood: 0,
  rms: 0,
  beatPulse: 0,
  intensity: 0,
  transient: 0,
  envelopes: { bass: 0, mids: 0, treble: 0, master: 0 },
  time: 0,
  bpmEstimate: 120,
  barPhase: 0,
}

function binToHz(bin: number, sampleRate: number, fftSize: number) {
  return (bin * sampleRate) / fftSize
}

function bandEnergy(
  data: Uint8Array,
  sampleRate: number,
  fftSize: number,
  minHz: number,
  maxHz: number,
): number {
  let sum = 0
  let count = 0
  for (let i = 0; i < data.length; i++) {
    const hz = binToHz(i, sampleRate, fftSize)
    if (hz >= minHz && hz < maxHz) {
      sum += data[i]! / 255
      count++
    }
  }
  return count > 0 ? sum / count : 0
}

function waveformRms(waveform: Uint8Array): number {
  let sum = 0
  for (let i = 0; i < waveform.length; i++) {
    const v = (waveform[i]! - 128) / 128
    sum += v * v
  }
  return Math.sqrt(sum / waveform.length)
}

function waveformTransient(waveform: Uint8Array, prev: Float32Array): number {
  let diff = 0
  for (let i = 0; i < waveform.length; i++) {
    const v = waveform[i]! / 128 - 1
    diff += Math.abs(v - prev[i]!)
    prev[i] = v
  }
  return diff / waveform.length
}

export interface OnsetResult {
  strength: number
  hit: boolean
}

function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2
}

/** Median absolute deviation — robust adaptive threshold. */
function mad(values: number[], med: number): number {
  if (!values.length) return 0
  const devs = values.map((v) => Math.abs(v - med))
  return median(devs) * 1.4826
}

/**
 * Isolated band onset: energy + flux only inside center ± halfWidth Hz.
 */
export class IsolatedOnsetDetector {
  private prevBandEnergy = 0
  private signalHistory: number[] = []
  /** Song time of last hit (for pulse decay synced to playback). */
  private lastHit = -999
  /** Monotonic clock for refractory period (immune to seek/loop). */
  private lastHitMono = -999
  private lastSongTime = -1
  private lastStrength = 0
  private envelope = 0
  private slowBaseline = 0

  constructor(
    private readonly historySize = 36,
    private readonly madMul = 2.1,
  ) {}

  /** Seek, loop, or new track — reset adaptive state so detection recovers. */
  private syncSongTime(time: number) {
    if (this.lastSongTime >= 0 && time < this.lastSongTime - 0.1) {
      this.reset()
    }
    this.lastSongTime = time
  }

  detect(
    frequencyData: Uint8Array,
    ctx: AudioAnalysisContext,
    sensitivity: number,
    centerHz: number,
    bandHalfWidthHz: number,
    time: number,
    bpmHint = 120,
    resolveBand: (center: number, half: number) => { lowHz: number; highHz: number } = resolveKickIsolatedBand,
  ): OnsetResult {
    const { sampleRate, fftSize } = ctx
    this.syncSongTime(time)

    const sens = Math.max(0.4, Math.min(2.5, sensitivity || 1))
    const madScale = this.madMul / Math.sqrt(sens)
    const band = resolveBand(centerHz, bandHalfWidthHz)

    const bandLevel = Math.min(
      1,
      bandEnergy(frequencyData, sampleRate, fftSize, band.lowHz, band.highHz) * sens,
    )

    const flux = Math.max(0, bandLevel - this.prevBandEnergy)
    this.prevBandEnergy = bandLevel

    // Slow baseline tracks loud sections; decays so threshold does not stay pegged high.
    if (bandLevel > this.slowBaseline) {
      this.slowBaseline += (bandLevel - this.slowBaseline) * 0.06
    } else {
      this.slowBaseline += (bandLevel - this.slowBaseline) * 0.14
    }

    if (bandLevel > this.envelope) {
      this.envelope += (bandLevel - this.envelope) * 0.82
    } else {
      this.envelope *= 0.82
    }
    const envAttack = Math.max(0, bandLevel - this.envelope * 0.72)

    const signal = Math.min(1, flux * 4.2 + envAttack * 2.6 + bandLevel * 0.12)

    const prior = this.signalHistory.slice(-4)
    const prevSignal = prior[prior.length - 1] ?? 0
    const priorMax = prior.length ? Math.max(...prior) : 0

    const recent = this.signalHistory.slice(-14)
    const med = median(recent.length ? recent : this.signalHistory)
    const spread = mad(recent.length ? recent : this.signalHistory, med)
    const threshold = Math.max(
      this.slowBaseline * (0.42 + 0.18 / sens) + 0.06,
      med + spread * madScale,
    )

    const bpm = Math.max(70, Math.min(200, bpmHint))
    const minInterval = Math.min(0.58, Math.max(0.2, (42 / bpm) / sens))

    const strongFlux = flux > 0.055 * sens
    const isRising =
      strongFlux
      || signal > prevSignal * 1.025
      || signal > priorMax * 0.88
      || flux > 0.03 * sens

    const adaptiveHit =
      signal > threshold
      && flux > 0.028 * sens
      && isRising
    const absoluteHit =
      flux > 0.058 * sens
      && bandLevel > 0.08
      && isRising

    this.signalHistory.push(signal)
    if (this.signalHistory.length > this.historySize) this.signalHistory.shift()

    const nowMono = performance.now() / 1000
    if ((adaptiveHit || absoluteHit) && nowMono - this.lastHitMono >= minInterval) {
      this.lastHit = time
      this.lastHitMono = nowMono
      this.envelope *= 0.4
      this.lastStrength = Math.min(1, (signal - threshold) * 3.5 + flux * 2.2 + 0.2)
      return { strength: this.lastStrength, hit: true }
    }

    return { strength: 0, hit: false }
  }

  pulse(time: number): number {
    const age = time - this.lastHit
    if (age < 0 || age > 0.45) return 0
    return Math.max(0, this.lastStrength * (1 - age * 2.8))
  }

  level(
    frequencyData: Uint8Array,
    ctx: AudioAnalysisContext,
    sensitivity: number,
    centerHz: number,
    bandHalfWidthHz: number,
    resolveBand: (center: number, half: number) => { lowHz: number; highHz: number } = resolveKickIsolatedBand,
  ): number {
    const { sampleRate, fftSize } = ctx
    const sens = Math.max(0.4, Math.min(2.5, sensitivity || 1))
    const band = resolveBand(centerHz, bandHalfWidthHz)
    return Math.min(
      1,
      bandEnergy(frequencyData, sampleRate, fftSize, band.lowHz, band.highHz) * sens,
    )
  }

  reset() {
    this.prevBandEnergy = 0
    this.signalHistory = []
    this.lastHit = -999
    this.lastHitMono = -999
    this.lastSongTime = -1
    this.lastStrength = 0
    this.envelope = 0
    this.slowBaseline = 0
  }
}

/** @deprecated Alias — use IsolatedOnsetDetector */
export const KickDetector = IsolatedOnsetDetector

/** Adaptive threshold onset detector (legacy energy-only). */
export class OnsetDetector {
  private energyHistory: number[] = []
  private lastHit = -999

  constructor(
    private readonly minIntervalSec: number,
    private readonly historySize = 43,
    private readonly thresholdMul = 1.4,
  ) {}

  detect(energy: number, time: number): OnsetResult {
    this.energyHistory.push(energy)
    if (this.energyHistory.length > this.historySize) this.energyHistory.shift()

    const med = median(this.energyHistory)
    const spread = mad(this.energyHistory, med)
    const threshold = med + spread * this.thresholdMul

    if (energy > threshold && time - this.lastHit >= this.minIntervalSec) {
      this.lastHit = time
      return {
        strength: Math.min(1, (energy - threshold) * 4),
        hit: true,
      }
    }

    return { strength: 0, hit: false }
  }

  /** Decaying pulse after the last hit (for visuals). */
  pulse(time: number): number {
    return Math.max(0, 1 - (time - this.lastHit) * 3)
  }

  reset() {
    this.energyHistory = []
    this.lastHit = -999
  }
}

/** Kick onset + BPM / bar phase from kick intervals. */
export class BeatDetector {
  private readonly kickDetector = new IsolatedOnsetDetector()
  private beatIntervals: number[] = []
  private barStart = 0
  private lastKickTime = 0
  private lastSongTime = -1

  detect(
    frequencyData: Uint8Array,
    ctx: AudioAnalysisContext,
    kickSensitivity: number,
    kickFrequencyHz: number,
    kickBandHalfWidthHz: number,
    time: number,
    bpmOverride = 0,
  ): { kick: number; kickHit: boolean; beatPulse: number; bpm: number; barPhase: number } {
    if (this.lastSongTime >= 0 && time < this.lastSongTime - 0.1) {
      this.reset()
    }
    this.lastSongTime = time

    const override = Number.isFinite(bpmOverride) && bpmOverride > 0
      ? Math.max(70, Math.min(200, bpmOverride))
      : 0

    const computedBpmHint = this.beatIntervals.length
      ? 60 / (this.beatIntervals.reduce((a, b) => a + b, 0) / this.beatIntervals.length)
      : 120

    // bpmHint affects kick/snare onset refractory period.
    const bpmHint = override || computedBpmHint

    const prevKickTime = this.lastKickTime
    const { strength, hit } = this.kickDetector.detect(
      frequencyData,
      ctx,
      kickSensitivity,
      kickFrequencyHz,
      kickBandHalfWidthHz,
      time,
      bpmHint,
    )

    if (hit) {
      if (prevKickTime > 0) {
        const interval = time - prevKickTime
        if (interval > 0.26 && interval < 2) {
          this.beatIntervals.push(interval)
          if (this.beatIntervals.length > 10) this.beatIntervals.shift()
        }
      }
      if (this.barStart === 0) this.barStart = time
      this.lastKickTime = time
    }

    const computedBpm = this.beatIntervals.length
      ? 60 / (this.beatIntervals.reduce((a, b) => a + b, 0) / this.beatIntervals.length)
      : 120

    const bpm = override || computedBpm

    const barDuration = (60 / bpm) * 4
    const barPhase = this.barStart > 0 ? ((time - this.barStart) % barDuration) / barDuration : 0
    const pulse = this.kickDetector.pulse(time)

    return {
      kick: hit ? Math.max(strength, 0.3) : pulse * 0.45,
      kickHit: hit,
      beatPulse: pulse,
      bpm,
      barPhase,
    }
  }

  reset() {
    this.kickDetector.reset()
    this.beatIntervals = []
    this.barStart = 0
    this.lastKickTime = 0
    this.lastSongTime = -1
  }
}

export function analyzeAudioFrame(
  frequencyData: Uint8Array,
  waveformData: Uint8Array,
  ctx: AudioAnalysisContext,
  prevWave: Float32Array,
  beatDetector: BeatDetector,
  snareDetector: IsolatedOnsetDetector,
  sensitivity = 1,
  kickSensitivity = 1,
  kickFrequencyHz: number | undefined = 60,
  kickBandHalfWidthHz: number | undefined = 25,
  snareSensitivity = 1,
  snareFrequencyHz: number | undefined = 220,
  snareBandHalfWidthHz: number | undefined = 100,
  bpmOverride = 0,
  /** Song position in seconds (HTMLAudioElement.currentTime). */
  time = 0,
): { bands: FrequencyBands; reactive: AudioReactiveState } {
  const { sampleRate, fftSize } = ctx

  const bass = Math.min(1, bandEnergy(frequencyData, sampleRate, fftSize, 20, 180) * sensitivity)
  const mids = Math.min(1, bandEnergy(frequencyData, sampleRate, fftSize, 180, 2500) * sensitivity)
  const treble = Math.min(1, bandEnergy(frequencyData, sampleRate, fftSize, 2500, 12000) * sensitivity)
  const hihat = Math.min(1, bandEnergy(frequencyData, sampleRate, fftSize, 6000, 16000) * sensitivity * 1.2)
  const volume = Math.min(1, (bass + mids + treble) / 3)
  const rms = Math.min(1, waveformRms(waveformData) * sensitivity * 2.5)
  const transient = Math.min(1, waveformTransient(waveformData, prevWave) * sensitivity * 8)

  const kickCenter = Number.isFinite(kickFrequencyHz) ? kickFrequencyHz! : 60
  const kickHalf = Number.isFinite(kickBandHalfWidthHz) ? kickBandHalfWidthHz! : 25
  const snareCenter = Number.isFinite(snareFrequencyHz) ? snareFrequencyHz! : 220
  const snareHalf = Number.isFinite(snareBandHalfWidthHz) ? snareBandHalfWidthHz! : 100

  const { kick, kickHit, beatPulse, bpm, barPhase } = beatDetector.detect(
    frequencyData,
    ctx,
    kickSensitivity,
    kickCenter,
    kickHalf,
    time,
    bpmOverride,
  )

  const snareLive = snareDetector.level(
    frequencyData,
    ctx,
    snareSensitivity,
    snareCenter,
    snareHalf,
    resolveSnareIsolatedBand,
  )
  const { hit: snareHit, strength: snareStrength } = snareDetector.detect(
    frequencyData,
    ctx,
    snareSensitivity,
    snareCenter,
    snareHalf,
    time,
    bpm,
    resolveSnareIsolatedBand,
  )
  const snare = snareHit ? Math.max(snareStrength, snareLive * 0.5, 0.3) : Math.max(snareLive, snareDetector.pulse(time) * 0.45)
  const intensity = Math.min(1, bass * 0.45 + mids * 0.25 + treble * 0.15 + kick * 0.35)

  return {
    bands: { volume, bass, mids, treble },
    reactive: {
      volume,
      bass,
      mids,
      treble,
      kick,
      kickHit,
      snare,
      snareHit,
      hihat,
      vocals: mids * 0.55 + treble * 0.25 + volume * 0.2,
      beat: beatPulse,
      energy: rms,
      mood: intensity * 0.7 + treble * 0.3,
      rms,
      beatPulse,
      intensity,
      transient,
      envelopes: { bass, mids, treble, master: volume },
      time,
      bpmEstimate: bpm,
      barPhase,
    },
  }
}

export function smoothReactive(
  current: AudioReactiveState,
  target: AudioReactiveState,
  factor: number,
): AudioReactiveState {
  const lerp = (a: number, b: number) => a + (b - a) * (1 - factor)
  return {
    volume: lerp(current.volume, target.volume),
    bass: lerp(current.bass, target.bass),
    mids: lerp(current.mids, target.mids),
    treble: lerp(current.treble, target.treble),
    kick: Math.max(current.kick * factor, target.kick),
    kickHit: target.kickHit,
    snare: lerp(current.snare, target.snare),
    snareHit: target.snareHit,
    hihat: lerp(current.hihat, target.hihat),
    vocals: lerp(current.vocals, target.vocals),
    beat: Math.max(current.beat * factor, target.beat),
    energy: lerp(current.energy, target.energy),
    mood: lerp(current.mood, target.mood),
    rms: lerp(current.rms, target.rms),
    beatPulse: Math.max(current.beatPulse * factor, target.beatPulse),
    intensity: lerp(current.intensity, target.intensity),
    transient: Math.max(current.transient * factor, target.transient),
    envelopes: {
      bass: lerp(current.envelopes.bass, target.envelopes.bass),
      mids: lerp(current.envelopes.mids, target.envelopes.mids),
      treble: lerp(current.envelopes.treble, target.envelopes.treble),
      master: lerp(current.envelopes.master, target.envelopes.master),
    },
    time: target.time,
    bpmEstimate: target.bpmEstimate,
    barPhase: target.barPhase,
  }
}

export function getBass(state: AudioReactiveState) { return state.bass }
export function getMid(state: AudioReactiveState) { return state.mids }
export function getTreble(state: AudioReactiveState) { return state.treble }
export function getBeatPulse(state: AudioReactiveState) { return state.beatPulse }
export function getSmoothedVolume(state: AudioReactiveState) { return state.envelopes.master }

export function createEmptyReactive(): AudioReactiveState {
  return structuredClone(EMPTY_REACTIVE)
}
