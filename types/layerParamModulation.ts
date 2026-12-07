import type { LayerType } from '@/layers/shared/base'
import { CIRCULAR_BARS_LAYER_PARAM_KEYS } from '@/layers/circularBars/model'
import { WAVEFORM_LAYER_PARAM_KEYS } from '@/layers/waveform/model'
import { STEREO_TRACE_LAYER_PARAM_KEYS } from '@/layers/stereoTrace/model'
import { IMAGE_LAYER_PARAM_KEYS } from '@/layers/image/model'
import { VIDEO_LAYER_PARAM_KEYS } from '@/layers/video/model'
import { TEXT_LAYER_PARAM_KEYS } from '@/layers/text/model'
import { TIMER_LAYER_PARAM_KEYS } from '@/layers/timer/model'
import { SPECIFIC_LAYER_PARAM_KEYS } from '@/layers/specific/model'
import { COLOR_LAYER_PARAM_KEYS } from '@/layers/color/model'
import { SHAPE_LAYER_PARAM_KEYS } from '@/layers/shape/model'
import { TEXT3D_LAYER_PARAM_KEYS } from '@/layers/text3d/model'
import { OBJECT3D_LAYER_PARAM_KEYS } from '@/layers/object3d/model'
import { SHADER_LAYER_PARAM_KEYS } from '@/layers/shader/model'
import { SNOW_LAYER_PARAM_KEYS } from '@/layers/snow/model'
import { STARS_LAYER_PARAM_KEYS } from '@/layers/stars/model'
import { CASSETTE_LAYER_PARAM_KEYS } from '@/layers/cassette/model'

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
  STARS_LAYER_PARAM_KEYS,
  CASSETTE_LAYER_PARAM_KEYS,
}

/** Layer parameters that support audio / timeline modulation. */
export type LayerParamKey =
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
}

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
  audio: 'React to audio',
  timeline: 'Timed animation',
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

export const LAYER_PARAM_KEYS_BY_TYPE: Record<LayerType, LayerParamKey[]> = {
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
  stars: STARS_LAYER_PARAM_KEYS,
  cassette: CASSETTE_LAYER_PARAM_KEYS,
}

export const DEFAULT_PARAM_AUDIO: LayerParamAudioBinding = {
  enabled: false,
  drives: [],
  amount: 1,
  frequency: 1,
  reverse: false,
  easing: 'easeOut',
  bezier: [0, 0, 0.58, 1],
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