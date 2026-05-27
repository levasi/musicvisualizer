/// <reference lib="webworker" />
import type { EssentiaMirFrame, EssentiaWorkerInMessage, EssentiaWorkerOutMessage } from '~/types/audioMir'

import Essentia from 'essentia.js/dist/essentia.js-core.es.js'

let essentia: Essentia | null = null
let prevSpecArr: Float32Array | null = null
const ring = new Float32Array(16384)
let ringWrite = 0
let ringFilled = 0
let rhythmCooldown = 0
let lastBpm = 120
let lastBeatConf = 0
let lastBarPhase = 0
let lastSongTime = 0

const FRAME = 2048
const smooth: EssentiaMirFrame = {
  spectralCentroid: 0,
  spectralRolloff: 0,
  spectralFlatness: 0,
  spectralFlux: 0,
  mfccEnergy: 0,
  chromaEnergy: 0,
  onsetStrength: 0,
  loudness: 0,
  percussive: 0,
  harmonic: 0,
  bpm: 120,
  beatConfidence: 0,
  barPhase: 0,
}

function post(out: EssentiaWorkerOutMessage) {
  self.postMessage(out)
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function norm(val: number, min: number, max: number) {
  if (!Number.isFinite(val)) return 0
  return Math.max(0, Math.min(1, (val - min) / (max - min)))
}

function vecToArray(api: Essentia, v: unknown): number[] {
  try {
    return Array.from(api.vectorToArray(v as never))
  } catch {
    return []
  }
}

function freeVec(api: Essentia, v: unknown) {
  if (v) {
    try { api.delete(v) } catch { /* noop */ }
  }
}

function smoothFrame(next: EssentiaMirFrame, factor = 0.35) {
  const keys = Object.keys(smooth) as (keyof EssentiaMirFrame)[]
  for (const k of keys) {
    if (k === 'bpm') {
      smooth.bpm = lerp(smooth.bpm, next.bpm, factor)
    } else {
      smooth[k] = lerp(smooth[k], next[k], factor)
    }
  }
}

function pushRing(samples: Float32Array) {
  for (let i = 0; i < samples.length; i++) {
    ring[ringWrite] = samples[i]!
    ringWrite = (ringWrite + 1) % ring.length
    ringFilled = Math.min(ring.length, ringFilled + 1)
  }
}

function getRingSnapshot(): Float32Array {
  const out = new Float32Array(ringFilled)
  const start = (ringWrite - ringFilled + ring.length) % ring.length
  for (let i = 0; i < ringFilled; i++) {
    out[i] = ring[(start + i) % ring.length]!
  }
  return out
}

function analyzeFrame(samples: Float32Array, sampleRate: number, songTime: number): EssentiaMirFrame {
  const api = essentia! as Essentia
  const frame = samples.length >= FRAME
    ? samples.subarray(samples.length - FRAME)
    : samples

  const vec = api.arrayToVector(frame)
  const windowed = api.Windowing(vec, true, FRAME, 'hann')
  freeVec(api, vec)

  const specOut = api.Spectrum(windowed.frame)
  const spectrum = specOut.spectrum

  const centroid = api.Centroid(spectrum).centroid
  const rolloff = api.RollOff(spectrum, 0.85, sampleRate).rollOff
  const flatness = api.Flatness(spectrum).flatness

  const specArr = vecToArray(api, spectrum)
  let flux = 0
  if (prevSpecArr && prevSpecArr.length === specArr.length) {
    for (let i = 0; i < specArr.length; i++) {
      flux += Math.max(0, specArr[i]! - prevSpecArr[i]!)
    }
    flux /= specArr.length
  }
  prevSpecArr = Float32Array.from(specArr)

  const mfccOut = api.MFCC(spectrum, undefined, undefined, undefined, undefined, undefined, undefined, undefined, 40, 13, sampleRate) as { mfcc: unknown }
  const mfccArr = vecToArray(api, mfccOut.mfcc)
  freeVec(api, mfccOut.mfcc)

  const peaks = api.SpectralPeaks(spectrum, 60, sampleRate)
  const hpcpOut = api.HPCP(peaks.frequencies, peaks.magnitudes, sampleRate) as { hpcp: unknown }
  const hpcpArr = vecToArray(api, hpcpOut.hpcp)
  freeVec(api, peaks.frequencies)
  freeVec(api, peaks.magnitudes)
  freeVec(api, hpcpOut.hpcp)

  const rms = api.RMS(windowed.frame).rms
  freeVec(api, windowed.frame)
  freeVec(api, spectrum)

  const chromaEnergy = hpcpArr.length
    ? hpcpArr.reduce((a, b) => a + Math.abs(b), 0) / hpcpArr.length
    : 0
  const mfccEnergy = mfccArr.length
    ? mfccArr.slice(1, 4).reduce((a, b) => a + Math.abs(b), 0) / 3
    : 0

  const onsetStrength = norm(flux, 0, 1.2)
  const percussive = Math.min(1, onsetStrength * 0.65 + norm(rms, 0, 0.35) * 0.35)
  const harmonic = Math.min(1, chromaEnergy * 0.7 + (1 - onsetStrength) * 0.3)

  let bpm = lastBpm
  let beatConfidence = lastBeatConf
  let barPhase = lastBarPhase

  rhythmCooldown -= 1
  if (ringFilled >= 8192 && rhythmCooldown <= 0) {
    rhythmCooldown = 24
    try {
      const snap = getRingSnapshot()
      const sig = api.arrayToVector(snap)
      const rhythm = api.RhythmExtractor2013(sig, 208, 'multifeature', 40)
      freeVec(api, sig)
      if (rhythm.bpm > 0) {
        bpm = rhythm.bpm
        beatConfidence = norm(rhythm.confidence, 0, 5)
        const beatDur = 60 / bpm
        barPhase = (songTime % (beatDur * 4)) / (beatDur * 4)
      }
      freeVec(api, rhythm.ticks)
    } catch {
      // rhythm pass is optional
    }
  }

  lastBpm = bpm
  lastBeatConf = beatConfidence
  lastBarPhase = barPhase
  lastSongTime = songTime

  return {
    spectralCentroid: norm(centroid, 200, 6000),
    spectralRolloff: norm(rolloff, 500, 12000),
    spectralFlatness: norm(flatness, 0, 0.4),
    spectralFlux: onsetStrength,
    mfccEnergy: norm(mfccEnergy, 0, 80),
    chromaEnergy: norm(chromaEnergy, 0, 0.35),
    onsetStrength,
    loudness: norm(rms, 0, 0.45),
    percussive,
    harmonic,
    bpm,
    beatConfidence,
    barPhase,
  }
}

async function initWasm(wasmUrl: string) {
  const mod = await import('essentia.js/dist/essentia-wasm.web.js')
  const factory = mod.default
  if (typeof factory !== 'function') {
    throw new Error('Essentia WASM loader is not a function')
  }
  const wasm = await factory({
    locateFile: () => wasmUrl,
  })
  essentia = new Essentia(wasm)
  post({ type: 'ready' })
}

self.onmessage = async (ev: MessageEvent<EssentiaWorkerInMessage>) => {
  const msg = ev.data
  try {
    if (msg.type === 'init') {
      await initWasm(msg.wasmUrl ?? '/essentia/essentia-wasm.web.wasm')
      return
    }
    if (msg.type === 'dispose') {
      prevSpecArr = null
      essentia = null
      return
    }
    if (msg.type === 'analyze' && essentia && msg.samples && msg.sampleRate) {
      pushRing(msg.samples)
      const raw = analyzeFrame(msg.samples, msg.sampleRate, msg.songTime ?? lastSongTime)
      smoothFrame(raw, 0.4)
      post({ type: 'features', features: { ...smooth } })
    }
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
