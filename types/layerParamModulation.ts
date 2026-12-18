import type { LayerType } from '@/layers/shared/base'
import { CIRCULAR_BARS_LAYER_PARAM_KEYS } from '@/layers/circularBars/model'
import { WAVEFORM_LAYER_PARAM_KEYS, WAVEFORM_PARAM_RANGES } from '@/layers/waveform/model'
import { STEREO_TRACE_LAYER_PARAM_KEYS, STEREO_TRACE_PARAM_RANGES } from '@/layers/stereoTrace/model'
import { IMAGE_LAYER_PARAM_KEYS, IMAGE_PARAM_RANGES } from '@/layers/image/model'
import { VIDEO_LAYER_PARAM_KEYS } from '@/layers/video/model'
import { TEXT_LAYER_PARAM_KEYS } from '@/layers/text/model'
import { TIMER_LAYER_PARAM_KEYS } from '@/layers/timer/model'
import { SPECIFIC_LAYER_PARAM_KEYS } from '@/layers/specific/model'
import { COLOR_LAYER_PARAM_KEYS } from '@/layers/color/model'
import { SHAPE_LAYER_PARAM_KEYS } from '@/layers/shape/model'
import { TEXT3D_LAYER_PARAM_KEYS } from '@/layers/text3d/model'
import { OBJECT3D_LAYER_PARAM_KEYS } from '@/layers/object3d/model'
import { SHADER_LAYER_PARAM_KEYS } from '@/layers/shader/model'
import { SNOW_LAYER_PARAM_KEYS, SNOW_PARAM_RANGES } from '@/layers/snow/model'
import {
  DISCO_LIGHTS_LAYER_PARAM_KEYS,
  DISCO_LIGHTS_PARAM_RANGES,
} from '@/layers/discoLights/model'
import { MIST_LAYER_PARAM_KEYS, MIST_PARAM_RANGES } from '@/layers/mist/model'
import { MIST3D_LAYER_PARAM_KEYS, MIST3D_PARAM_RANGES } from '@/layers/mist3d/model'
import { LIGHTS3D_LAYER_PARAM_KEYS, LIGHTS3D_PARAM_RANGES } from '@/layers/lights3d/model'
import { STARS_LAYER_PARAM_KEYS, STARS_PARAM_RANGES } from '@/layers/stars/model'
import {
  SPECTROGRAM_LAYER_PARAM_KEYS,
  SPECTROGRAM_PARAM_RANGES,
} from '@/layers/spectrogram/model'
import { CASSETTE_LAYER_PARAM_KEYS, CASSETTE_PARAM_RANGES } from '@/layers/cassette/model'

export {
  CIRCULAR_BARS_LAYER_PARAM_KEYS,
  WAVEFORM_LAYER_PARAM_KEYS,
  STEREO_TRACE_LAYER_PARAM_KEYS,
  IMAGE_LAYER_PARAM_KEYS,
  VIDEO_LAYER_PARAM_KEYS,
  TEXT_LAYER_PARAM_KEYS,
  TIMER_LAYER_PARAM_KEYS,
  SPECIFIC_LAYER_PARAM_KEYS,
  COLOR_LAYER_PARAM_KEYS,
  SHAPE_LAYER_PARAM_KEYS,
  TEXT3D_LAYER_PARAM_KEYS,
  OBJECT3D_LAYER_PARAM_KEYS,
  SHADER_LAYER_PARAM_KEYS,
  SNOW_LAYER_PARAM_KEYS,
  DISCO_LIGHTS_LAYER_PARAM_KEYS,
  MIST_LAYER_PARAM_KEYS,
  MIST3D_LAYER_PARAM_KEYS,
  STARS_LAYER_PARAM_KEYS,
  CASSETTE_LAYER_PARAM_KEYS,
}

/**
 * Numeric param range from a layer's `*_PARAM_RANGES` table. Setting `animate: true`
 * is all it takes to make the param animatable: the engine swings the layer field
 * within min–max each frame and `LayerParamWithAnimation` shows the controls.
 * Only flag params that are cheap to change every frame (no texture/geometry rebuilds).
 */
export interface ParamRange {
  min: number
  max: number
  step: number
  animate?: boolean
}

export type ParamRanges = Readonly<Record<string, ParamRange>>

/** Every layer's range table — register new `*_PARAM_RANGES` here. */
export const PARAM_RANGES_BY_TYPE = {
  image: IMAGE_PARAM_RANGES,
  snow: SNOW_PARAM_RANGES,
  discoLights: DISCO_LIGHTS_PARAM_RANGES,
  mist: MIST_PARAM_RANGES,
  mist3d: MIST3D_PARAM_RANGES,
  lights3d: LIGHTS3D_PARAM_RANGES,
  stars: STARS_PARAM_RANGES,
  spectrogram: SPECTROGRAM_PARAM_RANGES,
  cassette: CASSETTE_PARAM_RANGES,
  waveform: WAVEFORM_PARAM_RANGES,
  stereoTrace: STEREO_TRACE_PARAM_RANGES,
} as const satisfies Partial<Record<LayerType, ParamRanges>>

type RegisteredRanges = (typeof PARAM_RANGES_BY_TYPE)[keyof typeof PARAM_RANGES_BY_TYPE]
type AnimatedKeysOf<T> = T extends unknown
  ? { [K in keyof T]: T[K] extends { animate: true } ? K : never }[keyof T]
  : never

/** Any key from a registered range table. */
export type RangeParamKey = Extract<
  RegisteredRanges extends infer T ? (T extends unknown ? keyof T : never) : never,
  string
>

/** Range-table params flagged `animate: true`. */
export type AnimatedRangeParamKey = Extract<AnimatedKeysOf<RegisteredRanges>, string>

/** Range table for a layer type, if it has one. */
export function paramRangesFor(type: LayerType): ParamRanges | undefined {
  return (PARAM_RANGES_BY_TYPE as Partial<Record<LayerType, ParamRanges>>)[type]
}

/** Keys flagged `animate: true` in a layer type's range table. */
export function animatedRangeKeys(type: LayerType): AnimatedRangeParamKey[] {
  const ranges = paramRangesFor(type)
  if (!ranges) return []
  return Object.keys(ranges).filter((key) => ranges[key]!.animate) as AnimatedRangeParamKey[]
}

/** Layer parameters that support audio / timeline modulation. */
export type LayerParamKey = BuiltinLayerParamKey | AnimatedRangeParamKey

/**
 * Legacy params with hand-written handling in `computeLayerModulationDeltas`.
 * New params should use `animate: true` in a range table instead.
 */
export type BuiltinLayerParamKey =
  | 'opacity'
  | 'scale'
  | 'offsetX'
  | 'offsetY'
  | 'rotation'
  | 'intensity'
  | 'fontSize'
  | 'rotationX'
  | 'rotationY'
  | 'extrudeDepth'
  | 'emissiveIntensity'

export type LayerEasingId =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'easeInQuad'
  | 'easeOutQuad'
  | 'easeInOutQuad'
  | 'easeInCubic'
  | 'easeOutCubic'
  | 'easeInOutCubic'
  | 'easeInExpo'
  | 'easeOutExpo'
  | 'customBezier'

/** CSS cubic-bezier control points (x1, y1, x2, y2). */
export type CubicBezier = [number, number, number, number]

export interface LayerParamAudioBinding {
  enabled: boolean
  /** `SpectrumFrequencyBand.id` values from the frequency graph. */
  drives: string[]
  /** 0–2 — strength of the audio-driven change (1 = default). */
  amount: number
  /** Oscillation speed multiplier (1 = default). */
  frequency: number
  /** When true, modulates above and below the base value. */
  reverse: boolean
  easing: LayerEasingId
  bezier?: CubicBezier
  /** Beats (quarter notes) between BPM-trigger pulses, e.g. 0.5 = 1/8 notes. */
  bpmDivision: number
  /** Shifts BPM triggers by this fraction (-1–1) of one division; positive = later. */
  bpmOffset: number
}

/** BPM trigger time divisions, in beats (quarter notes) per pulse. */
export const BPM_DIVISION_OPTIONS: { label: string; beats: number }[] = [
  { label: '1/1', beats: 4 },
  { label: '1/2', beats: 2 },
  { label: '1/4', beats: 1 },
  { label: '1/8', beats: 0.5 },
  { label: '1/16', beats: 0.25 },
]

/** Drive id for the BPM trigger (pulses once per beat at the project BPM). */
export const BPM_AUDIO_DRIVE = 'beat'

/** Timeline playback style. `spin` is for angular params (continuous one-direction rotation). */
export type LayerParamTimelineMode = 'modulate' | 'spin'

export interface LayerParamTimelineBinding {
  enabled: boolean
  /** Oscillate vs continuous spin (rotation / rotationX / rotationY). */
  mode: LayerParamTimelineMode
  /** 0–2 — strength of the timed change (1 = default). Ignored when mode is `spin`. */
  amount: number
  /** Cycles per second multiplier (1 = default). Ignored when mode is `spin`. */
  frequency: number
  /** When true, modulates above and below the base value. Ignored when mode is `spin`. */
  reverse: boolean
  /** Degrees per second when mode is `spin`. Sign sets direction (positive = clockwise). */
  spinSpeed: number
  /** Seconds per loop cycle (or one-shot duration when loop is off). Ignored when mode is `spin`. */
  duration: number
  /** Seconds before the first cycle / spin starts. */
  delay: number
  easing: LayerEasingId
  bezier?: CubicBezier
  loop: boolean
  /** Reverse direction on alternating loops. Ignored when mode is `spin`. */
  alternate: boolean
}

/** Params that support continuous one-direction spin on the timeline. */
export const LAYER_PARAM_SPIN_KEYS: LayerParamKey[] = [
  'rotation',
  'rotationX',
  'rotationY',
]

export function layerParamSupportsSpin(paramKey: LayerParamKey): boolean {
  return LAYER_PARAM_SPIN_KEYS.includes(paramKey)
}

export interface LayerParamModulation {
  audio?: LayerParamAudioBinding
  timeline?: LayerParamTimelineBinding
}

/** Exclusive animation driver for a parameter (audio and timeline no longer stack). */
export type LayerParamDriver = 'off' | 'audio' | 'timeline'

export const LAYER_PARAM_DRIVER_LABELS: Record<LayerParamDriver, string> = {
  off: 'Off',
  audio: 'Audio',
  timeline: 'Timed',
}

export type LayerParamModulations = Partial<Record<LayerParamKey, LayerParamModulation>>

export const LAYER_EASING_LABELS: Record<LayerEasingId, string> = {
  linear: 'Linear',
  easeIn: 'Ease in',
  easeOut: 'Ease out',
  easeInOut: 'Ease in-out',
  easeInQuad: 'Quad in',
  easeOutQuad: 'Quad out',
  easeInOutQuad: 'Quad in-out',
  easeInCubic: 'Cubic in',
  easeOutCubic: 'Cubic out',
  easeInOutCubic: 'Cubic in-out',
  easeInExpo: 'Expo in',
  easeOutExpo: 'Expo out',
  customBezier: 'Custom bezier',
}

/** Named cubic-bezier presets (same idea as CSS / GSAP CustomEase). */
export const LAYER_EASING_BEZIER: Record<LayerEasingId, CubicBezier | null> = {
  linear: [0, 0, 1, 1],
  easeIn: [0.42, 0, 1, 1],
  easeOut: [0, 0, 0.58, 1],
  easeInOut: [0.42, 0, 0.58, 1],
  easeInQuad: [0.55, 0.085, 0.68, 0.53],
  easeOutQuad: [0.25, 0.46, 0.45, 0.94],
  easeInOutQuad: [0.455, 0.03, 0.515, 0.955],
  easeInCubic: [0.55, 0.055, 0.675, 0.19],
  easeOutCubic: [0.215, 0.61, 0.355, 1],
  easeInOutCubic: [0.645, 0.045, 0.355, 1],
  easeInExpo: [0.95, 0.05, 0.795, 0.035],
  easeOutExpo: [0.19, 1, 0.22, 1],
  customBezier: null,
}

export const LAYER_EASING_OPTIONS: LayerEasingId[] = [
  'linear',
  'easeIn',
  'easeOut',
  'easeInOut',
  'easeInQuad',
  'easeOutQuad',
  'easeInOutQuad',
  'easeInCubic',
  'easeOutCubic',
  'easeInOutCubic',
  'easeInExpo',
  'easeOutExpo',
  'customBezier',
]

const BUILTIN_PARAM_KEYS_BY_TYPE: Record<LayerType, LayerParamKey[]> = {
  image: IMAGE_LAYER_PARAM_KEYS,
  video: VIDEO_LAYER_PARAM_KEYS,
  text: TEXT_LAYER_PARAM_KEYS,
  timer: TIMER_LAYER_PARAM_KEYS,
  specific: SPECIFIC_LAYER_PARAM_KEYS,
  circularBars: CIRCULAR_BARS_LAYER_PARAM_KEYS,
  waveform: WAVEFORM_LAYER_PARAM_KEYS,
  stereoTrace: STEREO_TRACE_LAYER_PARAM_KEYS,
  color: COLOR_LAYER_PARAM_KEYS,
  shape: SHAPE_LAYER_PARAM_KEYS,
  text3d: TEXT3D_LAYER_PARAM_KEYS,
  object3d: OBJECT3D_LAYER_PARAM_KEYS,
  shader: SHADER_LAYER_PARAM_KEYS,
  snow: SNOW_LAYER_PARAM_KEYS,
  discoLights: DISCO_LIGHTS_LAYER_PARAM_KEYS,
  mist: MIST_LAYER_PARAM_KEYS,
  mist3d: MIST3D_LAYER_PARAM_KEYS,
  lights3d: LIGHTS3D_LAYER_PARAM_KEYS,
  stars: STARS_LAYER_PARAM_KEYS,
  spectrogram: SPECTROGRAM_LAYER_PARAM_KEYS,
  cassette: CASSETTE_LAYER_PARAM_KEYS,
}

/** Builtin keys plus range-table params flagged `animate: true`. */
export const LAYER_PARAM_KEYS_BY_TYPE = Object.fromEntries(
  Object.entries(BUILTIN_PARAM_KEYS_BY_TYPE).map(([type, keys]) => [
    type,
    [...keys, ...animatedRangeKeys(type as LayerType)],
  ]),
) as Record<LayerType, LayerParamKey[]>

export const DEFAULT_PARAM_AUDIO: LayerParamAudioBinding = {
  enabled: false,
  drives: [],
  amount: 1,
  frequency: 1,
  reverse: false,
  easing: 'easeOut',
  bezier: [0, 0, 0.58, 1],
  bpmDivision: 1,
  bpmOffset: 0,
}

export const DEFAULT_PARAM_TIMELINE: LayerParamTimelineBinding = {
  enabled: false,
  mode: 'modulate',
  amount: 1,
  frequency: 1,
  reverse: false,
  spinSpeed: 45,
  duration: 2,
  delay: 0,
  easing: 'easeInOut',
  bezier: [0.42, 0, 0.58, 1],
  loop: true,
  alternate: false,
}