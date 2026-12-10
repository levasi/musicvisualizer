import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import type { AudioReactiveState } from '~/types/visualizer'
import type { LayerAnimProperty, LayerAudioDrive, LayerType, VisualizerLayer } from '~/types/layers'
import { LAYER_ANIM_PROPERTIES } from '~/types/layers'
import {
  BPM_AUDIO_DRIVE,
  DEFAULT_PARAM_AUDIO,
  DEFAULT_PARAM_TIMELINE,
  IMAGE_LAYER_PARAM_KEYS,
  LAYER_PARAM_KEYS_BY_TYPE,
  TEXT_LAYER_PARAM_KEYS,
  animatedRangeKeys,
  layerParamSupportsSpin,
  paramRangesFor,
  type LayerParamAudioBinding,
  type LayerParamDriver,
  type LayerParamKey,
  type LayerParamModulation,
  type LayerParamModulations,
  type LayerParamTimelineBinding,
} from '~/types/layerParamModulation'
import { applyEasing, easingToBipolar } from '~/utils/easing'
import { combineBandDrives, isLegacyAudioDrive } from '~/utils/layerBandDrives'
import type { SpectrumBandHitTrackerStore } from '~/utils/spectrumBandHits'
import { resolveLayerAudioAnimation } from '~/utils/layerAudioAnimation'

export const PARAM_MOD_SCALE_FACTOR = 0.14
export const PARAM_MOD_OFFSET_RANGE = 0.05
export const PARAM_MOD_ROTATION_DEG = 4
export const PARAM_MOD_OPACITY_FACTOR = 0.15
export const PARAM_MOD_INTENSITY_FACTOR = 0.5
export const PARAM_MOD_FONT_SIZE_FACTOR = 0.2
export const PARAM_MOD_ROTATION_3D_DEG = 20
export const PARAM_MOD_EXTRUDE_DEPTH_FACTOR = 0.3
export const PARAM_MOD_EMISSIVE_FACTOR = 1

function legacyAnimPropertyForParam(key: LayerParamKey): LayerAnimProperty | null {
  switch (key) {
    case 'scale':
      return 'scale'
    case 'offsetX':
    case 'offsetY':
      return 'position'
    case 'rotation':
      return 'rotation'
    case 'opacity':
      return 'opacity'
    default:
      return null
  }
}

function mergeAudioBinding(
  stored: LayerParamAudioBinding | undefined,
  legacyDrives: LayerAudioDrive[],
): LayerParamAudioBinding {
  const base = {
    ...DEFAULT_PARAM_AUDIO,
    ...stored,
    drives: stored?.drives ? [...stored.drives] : [],
    bezier: stored?.bezier ? [...stored.bezier] as [number, number, number, number] : DEFAULT_PARAM_AUDIO.bezier,
  }
  if (!stored && legacyDrives.length) {
    return { ...base, enabled: true, drives: [...legacyDrives] }
  }
  return base
}

function mergeTimelineBinding(
  stored: LayerParamTimelineBinding | undefined,
): LayerParamTimelineBinding {
  return {
    ...DEFAULT_PARAM_TIMELINE,
    ...stored,
    bezier: stored?.bezier
      ? [...stored.bezier] as [number, number, number, number]
      : DEFAULT_PARAM_TIMELINE.bezier,
  }
}

function cloneParamModulationEntry(entry: LayerParamModulation): LayerParamModulation {
  return {
    audio: entry.audio
      ? {
        ...DEFAULT_PARAM_AUDIO,
        ...entry.audio,
        drives: [...entry.audio.drives],
        bezier: entry.audio.bezier
          ? [...entry.audio.bezier] as [number, number, number, number]
          : DEFAULT_PARAM_AUDIO.bezier,
      }
      : undefined,
    timeline: entry.timeline
      ? {
        ...DEFAULT_PARAM_TIMELINE,
        ...entry.timeline,
        bezier: entry.timeline.bezier
          ? [...entry.timeline.bezier] as [number, number, number, number]
          : DEFAULT_PARAM_TIMELINE.bezier,
      }
      : undefined,
  }
}

/**
 * Which driver is active. If older projects had both enabled, prefer audio
 * (music-reactive) and turn timeline off when enforcing exclusivity.
 */
export function paramModulationDriver(mod: LayerParamModulation): LayerParamDriver {
  const audioOn = mod.audio?.enabled === true
  const timelineOn = mod.timeline?.enabled === true
  if (audioOn) return 'audio'
  if (timelineOn) return 'timeline'
  return 'off'
}

/** Ensure only one of audio / timeline is enabled. */
export function enforceExclusiveParamDriver(mod: LayerParamModulation): LayerParamModulation {
  const driver = paramModulationDriver(mod)
  const audio = mod.audio ? { ...mod.audio, enabled: driver === 'audio' } : undefined
  const timeline = mod.timeline ? { ...mod.timeline, enabled: driver === 'timeline' } : undefined
  return { audio, timeline }
}

/** Shared strength / curve fields mirrored across both bindings for seamless driver switches. */
export type LayerParamSharedFields = Partial<
  Pick<LayerParamAudioBinding, 'amount' | 'frequency' | 'reverse' | 'easing' | 'bezier'>
>

export function patchSharedParamFields(
  mod: LayerParamModulation,
  shared: LayerParamSharedFields,
): LayerParamModulation {
  const audio = mod.audio
    ? {
      ...mod.audio,
      ...shared,
      drives: [...mod.audio.drives],
      bezier: shared.bezier
        ? ([...shared.bezier] as [number, number, number, number])
        : mod.audio.bezier
          ? ([...mod.audio.bezier] as [number, number, number, number])
          : DEFAULT_PARAM_AUDIO.bezier,
    }
    : undefined
  const timeline = mod.timeline
    ? {
      ...mod.timeline,
      ...shared,
      bezier: shared.bezier
        ? ([...shared.bezier] as [number, number, number, number])
        : mod.timeline.bezier
          ? ([...mod.timeline.bezier] as [number, number, number, number])
          : DEFAULT_PARAM_TIMELINE.bezier,
    }
    : undefined
  return { audio, timeline }
}

export function setParamModulationDriver(
  mod: LayerParamModulation,
  driver: LayerParamDriver,
): LayerParamModulation {
  const audio = {
    ...DEFAULT_PARAM_AUDIO,
    ...mod.audio,
    drives: [...(mod.audio?.drives ?? [])],
    enabled: driver === 'audio',
  }
  const timeline = {
    ...DEFAULT_PARAM_TIMELINE,
    ...mod.timeline,
    enabled: driver === 'timeline',
  }
  // Keep shared knobs aligned when flipping drivers.
  if (driver === 'audio' && mod.timeline) {
    audio.amount = mod.timeline.amount
    audio.frequency = mod.timeline.frequency
    audio.reverse = mod.timeline.reverse
    audio.easing = mod.timeline.easing
    audio.bezier = mod.timeline.bezier
      ? ([...mod.timeline.bezier] as [number, number, number, number])
      : audio.bezier
  }
  if (driver === 'timeline' && mod.audio) {
    timeline.amount = mod.audio.amount
    timeline.frequency = mod.audio.frequency
    timeline.reverse = mod.audio.reverse
    timeline.easing = mod.audio.easing
    timeline.bezier = mod.audio.bezier
      ? ([...mod.audio.bezier] as [number, number, number, number])
      : timeline.bezier
  }
  return { audio, timeline }
}

/** Preserve and normalize per-parameter animation settings for project save/load. */
export function normalizeLayerParamModulations(
  layerType: LayerType,
  stored?: LayerParamModulations,
): LayerParamModulations | undefined {
  if (!stored) return undefined
  const keys = LAYER_PARAM_KEYS_BY_TYPE[layerType]
  const out: LayerParamModulations = {}
  for (const key of keys) {
    const entry = stored[key]
    if (!entry) continue
    out[key] = cloneParamModulationEntry(
      enforceExclusiveParamDriver({
        audio: mergeAudioBinding(entry.audio, []),
        timeline: mergeTimelineBinding(entry.timeline),
      }),
    )
  }
  return Object.keys(out).length > 0 ? out : undefined
}

export function resolveParamModulation(
  layer: VisualizerLayer,
  key: LayerParamKey,
): LayerParamModulation {
  const stored = layer.paramModulations?.[key]
  const legacy = resolveLayerAudioAnimation(layer)
  const legacyProp = legacyAnimPropertyForParam(key)
  const legacyDrives = legacyProp ? legacy[legacyProp] : []

  return enforceExclusiveParamDriver({
    audio: mergeAudioBinding(stored?.audio, legacyDrives),
    timeline: mergeTimelineBinding(stored?.timeline),
  })
}

export function resolveAllParamModulations(layer: VisualizerLayer): Record<LayerParamKey, LayerParamModulation> {
  const keys = LAYER_PARAM_KEYS_BY_TYPE[layer.type]
  const out = {} as Record<LayerParamKey, LayerParamModulation>
  for (const key of keys) {
    out[key] = resolveParamModulation(layer, key)
  }
  return out
}

export function paramModulationIsDefault(mod: LayerParamModulation): boolean {
  // Settings left behind under "Off" have no effect, so they don't count as changes.
  if (paramModulationDriver(mod) === 'off') return true
  const audio = mod.audio!
  const timeline = mod.timeline!
  return !audio.enabled
    && audio.drives.length === 0
    && audio.amount === DEFAULT_PARAM_AUDIO.amount
    && audio.frequency === DEFAULT_PARAM_AUDIO.frequency
    && !audio.reverse
    && audio.easing === DEFAULT_PARAM_AUDIO.easing
    && !timeline.enabled
    && timeline.mode === DEFAULT_PARAM_TIMELINE.mode
    && timeline.amount === DEFAULT_PARAM_TIMELINE.amount
    && timeline.frequency === DEFAULT_PARAM_TIMELINE.frequency
    && !timeline.reverse
    && timeline.spinSpeed === DEFAULT_PARAM_TIMELINE.spinSpeed
    && timeline.duration === DEFAULT_PARAM_TIMELINE.duration
    && timeline.delay === DEFAULT_PARAM_TIMELINE.delay
    && timeline.easing === DEFAULT_PARAM_TIMELINE.easing
    && timeline.loop === DEFAULT_PARAM_TIMELINE.loop
    && timeline.alternate === DEFAULT_PARAM_TIMELINE.alternate
}

function audioBindingsEqual(
  a: LayerParamModulation['audio'],
  b: LayerParamModulation['audio'],
): boolean {
  if (!a || !b) return false
  return (
    a.enabled === b.enabled
    && a.drives.length === b.drives.length
    && a.drives.every((drive, index) => drive === b.drives[index])
    && a.amount === b.amount
    && a.frequency === b.frequency
    && a.reverse === b.reverse
    && a.easing === b.easing
    && a.bpmDivision === b.bpmDivision
    && a.bpmOffset === b.bpmOffset
  )
}

function timelineBindingsEqual(
  a: LayerParamModulation['timeline'],
  b: LayerParamModulation['timeline'],
): boolean {
  if (!a || !b) return false
  return (
    a.enabled === b.enabled
    && a.mode === b.mode
    && a.amount === b.amount
    && a.frequency === b.frequency
    && a.reverse === b.reverse
    && a.spinSpeed === b.spinSpeed
    && a.duration === b.duration
    && a.delay === b.delay
    && a.easing === b.easing
    && a.loop === b.loop
    && a.alternate === b.alternate
  )
}

export function paramModulationEquals(a: LayerParamModulation, b: LayerParamModulation): boolean {
  if (paramModulationDriver(a) === 'off' && paramModulationDriver(b) === 'off') return true
  return audioBindingsEqual(a.audio, b.audio) && timelineBindingsEqual(a.timeline, b.timeline)
}

export function layerParamModulationsAtDefaults(layer: VisualizerLayer): boolean {
  const keys = LAYER_PARAM_KEYS_BY_TYPE[layer.type]
  const legacy = resolveLayerAudioAnimation(layer)
  const hasLegacy = LAYER_ANIM_PROPERTIES.some((p) => legacy[p].length > 0)
  if (hasLegacy && !layer.paramModulations) return false
  return keys.every((key) => paramModulationIsDefault(resolveParamModulation(layer, key)))
}

export function resetLayerParamModulations(layer: VisualizerLayer): LayerParamModulations {
  const keys = LAYER_PARAM_KEYS_BY_TYPE[layer.type]
  const out: LayerParamModulations = {}
  for (const key of keys) {
    out[key] = {
      audio: { ...DEFAULT_PARAM_AUDIO, drives: [] },
      timeline: { ...DEFAULT_PARAM_TIMELINE },
    }
  }
  return out
}

export function updateParamModulation(
  layer: VisualizerLayer,
  key: LayerParamKey,
  patch: Partial<LayerParamModulation>,
): LayerParamModulations {
  const current = resolveParamModulation(layer, key)
  const next: LayerParamModulation = enforceExclusiveParamDriver({
    audio: { ...current.audio!, ...patch.audio },
    timeline: { ...current.timeline!, ...patch.timeline },
  })
  return {
    ...layer.paramModulations,
    [key]: cloneParamModulationEntry(next),
  }
}

export function computeAudioContribution(
  binding: LayerParamAudioBinding,
  audio: AudioReactiveState,
  mix: number,
  elapsed: number,
  bands: SpectrumFrequencyBand[],
  bandHits: SpectrumBandHitTrackerStore | null,
  /** Audio tab BPM; 0 = auto-detected track BPM. */
  projectBpm = 0,
): number {
  if (!binding.enabled || !binding.drives.length) return 0

  const bandDriveIds = binding.drives.filter(id => bands.some(b => b.id === id))
  const legacyDriveIds = binding.drives.filter(id => id !== BPM_AUDIO_DRIVE && isLegacyAudioDrive(id))
  let total = 0

  if (binding.drives.includes(BPM_AUDIO_DRIVE)) {
    const bpm = projectBpm > 0 ? projectBpm : audio.bpmEstimate
    const beats = binding.bpmDivision > 0 ? binding.bpmDivision : 1
    const cycles = audio.time * Math.max(1, bpm) / 60 / beats - (binding.bpmOffset || 0)
    const phase = cycles - Math.floor(cycles)
    // One smooth rise-and-fall per division (sine wave, shaped by the easing curve).
    const wave = (1 - Math.cos(phase * Math.PI * 2)) / 2
    const shaped = applyEasing(wave, binding.easing, binding.bezier)
    // Clock-driven: not scaled by audio intensity.
    total += shaped * binding.amount
  }

  if (bandDriveIds.length && bandHits) {
    const drive = combineBandDrives(bandDriveIds, bands, bandHits, audio)
    if (drive > 0.001) {
      total += drive * binding.amount * mix
    }
  }

  if (legacyDriveIds.length) {
    const drive = combineBandDrives(legacyDriveIds, bands, bandHits, audio)
    if (drive > 0.001) {
      const freq = Math.max(0.1, binding.frequency ?? 1)
      const cycleT = (elapsed * freq) % 1
      let shaped = applyEasing(cycleT, binding.easing, binding.bezier)
      if (binding.reverse) shaped = easingToBipolar(shaped)
      total += shaped * binding.amount * drive * mix
    }
  }

  return total
}

export function computeTimelineContribution(
  binding: LayerParamTimelineBinding,
  elapsed: number,
): number {
  if (!binding.enabled || binding.mode === 'spin' || binding.duration <= 0) return 0
  const elapsedAfterDelay = elapsed - binding.delay
  if (elapsedAfterDelay < 0) return 0

  const freq = binding.frequency ?? 1

  let t: number
  if (binding.loop) {
    t = ((elapsedAfterDelay * freq) % binding.duration) / binding.duration
    if (binding.alternate) {
      const cycle = Math.floor((elapsedAfterDelay * freq) / binding.duration)
      if (cycle % 2 === 1) t = 1 - t
    }
  } else {
    if (elapsedAfterDelay >= binding.duration) return 0
    t = Math.min(1, (elapsedAfterDelay * freq) / binding.duration)
  }

  let shaped = applyEasing(t, binding.easing, binding.bezier)
  if (binding.reverse) shaped = easingToBipolar(shaped)
  return shaped * binding.amount
}

/** Continuous angular spin in degrees (accumulates with elapsed time). */
export function computeTimelineSpinDegrees(
  binding: LayerParamTimelineBinding,
  elapsed: number,
): number {
  if (!binding.enabled || binding.mode !== 'spin') return 0
  const elapsedAfterDelay = elapsed - binding.delay
  if (elapsedAfterDelay <= 0) return 0
  return elapsedAfterDelay * (binding.spinSpeed ?? 0)
}

export interface LayerModulationDeltas {
  scaleMul: number
  offsetXAdd: number
  offsetYAdd: number
  rotationAddDeg: number
  opacityAdd: number
  intensityAdd: number
  fontSizeMul: number
  rotationXAddDeg: number
  rotationYAddDeg: number
  extrudeDepthMul: number
  emissiveIntensityAdd: number
}

/**
 * Applies audio / timeline animation to range-table params flagged `animate: true`.
 * Returns a copy with the animated field values, or the same layer when nothing animates.
 */
export function applyAnimatedParams(
  layer: VisualizerLayer,
  audio: AudioReactiveState,
  elapsed: number,
  mix: number,
  bands: SpectrumFrequencyBand[],
  bandHits: SpectrumBandHitTrackerStore | null,
  projectBpm = 0,
): VisualizerLayer {
  if (!layer.paramModulations) return layer
  const ranges = paramRangesFor(layer.type)
  if (!ranges) return layer

  let out: Record<string, unknown> | null = null
  for (const key of animatedRangeKeys(layer.type)) {
    if (!layer.paramModulations[key]) continue
    const base = (layer as unknown as Record<string, unknown>)[key]
    if (typeof base !== 'number') continue

    const mod = resolveParamModulation(layer, key)
    const driver = paramModulationDriver(mod)
    const total =
      driver === 'audio'
        ? computeAudioContribution(mod.audio!, audio, mix, elapsed, bands, bandHits, projectBpm)
        : driver === 'timeline'
          ? computeTimelineContribution(mod.timeline!, elapsed)
          : 0
    if (total === 0) continue

    const { min, max } = ranges[key]!
    out ??= { ...layer }
    out[key] = Math.min(max, Math.max(min, base + total * (max - min) * 0.5))
  }
  return (out as VisualizerLayer | null) ?? layer
}

/**
 * Legacy hand-written handling for builtin keys (wobble, spin, multipliers).
 * New params should use `animate: true` in a range table instead.
 */
export function computeLayerModulationDeltas(
  layer: VisualizerLayer,
  audio: AudioReactiveState,
  elapsed: number,
  mix: number,
  viewWidth: number,
  viewHeight: number,
  bands: SpectrumFrequencyBand[],
  bandHits: SpectrumBandHitTrackerStore | null,
  projectBpm = 0,
): LayerModulationDeltas {
  const mods = resolveAllParamModulations(layer)
  const deltas: LayerModulationDeltas = {
    scaleMul: 1,
    offsetXAdd: 0,
    offsetYAdd: 0,
    rotationAddDeg: 0,
    opacityAdd: 0,
    intensityAdd: 0,
    fontSizeMul: 1,
    rotationXAddDeg: 0,
    rotationYAddDeg: 0,
    extrudeDepthMul: 1,
    emissiveIntensityAdd: 0,
  }

  const wobbleSpeedX = 3.2
  const wobbleSpeedY = 2.7

  const ranges = paramRangesFor(layer.type)
  for (const key of LAYER_PARAM_KEYS_BY_TYPE[layer.type]) {
    // Range-table params are handled by `applyAnimatedParams`.
    if (ranges?.[key]?.animate) continue
    const mod = mods[key]
    const driver = paramModulationDriver(mod)
    const audioBinding = mod.audio!
    const timelineBinding = mod.timeline!

    const audioAmt =
      driver === 'audio'
        ? computeAudioContribution(audioBinding, audio, mix, elapsed, bands, bandHits, projectBpm)
        : 0
    const timelineAmt =
      driver === 'timeline'
        ? computeTimelineContribution(timelineBinding, elapsed)
        : 0
    const spinDeg =
      driver === 'timeline' && layerParamSupportsSpin(key)
        ? computeTimelineSpinDegrees(timelineBinding, elapsed)
        : 0
    const total = audioAmt + timelineAmt
    if (total === 0 && spinDeg === 0) continue
    // BPM trigger is clock-driven: keep it independent of audio intensity.
    const keyMix =
      driver === 'audio' && audioBinding.drives.includes(BPM_AUDIO_DRIVE) ? 1 : mix

    const wobbleFreq =
      driver === 'audio'
        ? (audioBinding.frequency ?? 1)
        : (timelineBinding.frequency ?? 1)

    switch (key) {
      case 'scale':
        deltas.scaleMul += total * PARAM_MOD_SCALE_FACTOR
        break
      case 'offsetX': {
        const wobble = Math.sin(elapsed * wobbleSpeedX * wobbleFreq)
        deltas.offsetXAdd += wobble * total * PARAM_MOD_OFFSET_RANGE * viewWidth * keyMix
        break
      }
      case 'offsetY': {
        const wobble = Math.cos(elapsed * wobbleSpeedY * wobbleFreq)
        deltas.offsetYAdd += wobble * total * PARAM_MOD_OFFSET_RANGE * viewHeight * keyMix
        break
      }
      case 'rotation':
        deltas.rotationAddDeg += total * PARAM_MOD_ROTATION_DEG * keyMix + spinDeg
        break
      case 'opacity':
        deltas.opacityAdd += total * PARAM_MOD_OPACITY_FACTOR * keyMix
        break
      case 'intensity':
        deltas.intensityAdd += total * PARAM_MOD_INTENSITY_FACTOR * keyMix
        break
      case 'fontSize':
        deltas.fontSizeMul += total * PARAM_MOD_FONT_SIZE_FACTOR
        break
      case 'rotationX':
        deltas.rotationXAddDeg += total * PARAM_MOD_ROTATION_3D_DEG * keyMix + spinDeg
        break
      case 'rotationY':
        deltas.rotationYAddDeg += total * PARAM_MOD_ROTATION_3D_DEG * keyMix + spinDeg
        break
      case 'extrudeDepth':
        deltas.extrudeDepthMul += total * PARAM_MOD_EXTRUDE_DEPTH_FACTOR
        break
      case 'emissiveIntensity':
        deltas.emissiveIntensityAdd += total * PARAM_MOD_EMISSIVE_FACTOR * keyMix
        break
      default:
        break
    }
  }

  return deltas
}
