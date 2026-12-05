import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

/** Stereo Lissajous / XY scope layer — left = X, right = Y. */
export interface StereoTraceLayer extends BaseLayer {
  type: 'stereoTrace'
  /** Plot size as a fraction of the shorter canvas edge. */
  size: number
  /** Stroke / tip color. */
  primaryColor: string
  /** Trail / glow companion color. */
  secondaryColor: string
  /** Visual gain of the XY figure. */
  amplitude: number
  /** How quickly the curve tracks live audio. */
  speed: number
  /** Temporal smoothing of the curve. */
  smoothing: number
  /** Phosphor trail length (0 = none, 1 = long). */
  trail: number
  /** Soft tip / body glow intensity. */
  glow: number
  /** Optional faint graticule (off by default). */
  showGraticule: boolean
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Shared slider / clamp ranges for every stereo-trace numeric param. */
export const STEREO_TRACE_PARAM_RANGES = {
  size: { min: 0.2, max: 1, step: 0.01 },
  amplitude: { min: 0, max: 4, step: 0.05 },
  speed: { min: 0.01, max: 0.06, step: 0.01 },
  smoothing: { min: 0, max: 1, step: 0.01 },
  trail: { min: 0, max: 1, step: 0.01 },
  glow: { min: 0, max: 1, step: 0.01 },
  scale: { min: 0.25, max: 2, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
} as const

export type StereoTraceParamRangeKey = keyof typeof STEREO_TRACE_PARAM_RANGES

export function clampStereoTraceParam(key: StereoTraceParamRangeKey, value: number): number {
  const { min, max } = STEREO_TRACE_PARAM_RANGES[key]
  return Math.min(max, Math.max(min, value))
}

/**
 * Defaults for newly inserted stereo-trace layers.
 * Single source of truth — create / reset / settings ranges all read from here.
 */
export const STEREO_TRACE_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Stereo Trace',
  visible: true,
  opacity: 0.95,
  size: 0.62,
  primaryColor: '#e8f0ff',
  secondaryColor: '#5b9dff',
  amplitude: 1.1,
  speed: 0.05,
  smoothing: 0.28,
  trail: 0.55,
  glow: 0.45,
  showGraticule: false,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

export const STEREO_TRACE_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'opacity',
]

export const STEREO_TRACE_LAYER_LABEL = 'Stereo Trace'

export function createStereoTraceLayer(partial?: Partial<StereoTraceLayer>): StereoTraceLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? STEREO_TRACE_LAYER_DEFAULTS.name),
    type: 'stereoTrace',
    visible: partial?.visible ?? STEREO_TRACE_LAYER_DEFAULTS.visible,
    opacity: clampStereoTraceParam('opacity', partial?.opacity ?? STEREO_TRACE_LAYER_DEFAULTS.opacity),
    locked: partial?.locked ?? STEREO_TRACE_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    size: clampStereoTraceParam('size', partial?.size ?? STEREO_TRACE_LAYER_DEFAULTS.size),
    primaryColor: partial?.primaryColor ?? STEREO_TRACE_LAYER_DEFAULTS.primaryColor,
    secondaryColor: partial?.secondaryColor ?? STEREO_TRACE_LAYER_DEFAULTS.secondaryColor,
    amplitude: clampStereoTraceParam(
      'amplitude',
      partial?.amplitude ?? STEREO_TRACE_LAYER_DEFAULTS.amplitude,
    ),
    speed: clampStereoTraceParam('speed', partial?.speed ?? STEREO_TRACE_LAYER_DEFAULTS.speed),
    smoothing: clampStereoTraceParam(
      'smoothing',
      partial?.smoothing ?? STEREO_TRACE_LAYER_DEFAULTS.smoothing,
    ),
    trail: clampStereoTraceParam('trail', partial?.trail ?? STEREO_TRACE_LAYER_DEFAULTS.trail),
    glow: clampStereoTraceParam('glow', partial?.glow ?? STEREO_TRACE_LAYER_DEFAULTS.glow),
    showGraticule: partial?.showGraticule ?? STEREO_TRACE_LAYER_DEFAULTS.showGraticule,
    offsetX: clampStereoTraceParam('offsetX', partial?.offsetX ?? STEREO_TRACE_LAYER_DEFAULTS.offsetX),
    offsetY: clampStereoTraceParam('offsetY', partial?.offsetY ?? STEREO_TRACE_LAYER_DEFAULTS.offsetY),
    scale: clampStereoTraceParam('scale', partial?.scale ?? STEREO_TRACE_LAYER_DEFAULTS.scale),
    rotation: clampStereoTraceParam(
      'rotation',
      partial?.rotation ?? STEREO_TRACE_LAYER_DEFAULTS.rotation,
    ),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetStereoTraceToFactory(layer: StereoTraceLayer): StereoTraceLayer {
  return createStereoTraceLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isStereoTraceAtFactoryDefaults(layer: StereoTraceLayer): boolean {
  return (
    layer.visible === STEREO_TRACE_LAYER_DEFAULTS.visible
    && layer.opacity === STEREO_TRACE_LAYER_DEFAULTS.opacity
    && layer.locked === STEREO_TRACE_LAYER_DEFAULTS.locked
    && layer.size === STEREO_TRACE_LAYER_DEFAULTS.size
    && layer.primaryColor === STEREO_TRACE_LAYER_DEFAULTS.primaryColor
    && layer.secondaryColor === STEREO_TRACE_LAYER_DEFAULTS.secondaryColor
    && layer.amplitude === STEREO_TRACE_LAYER_DEFAULTS.amplitude
    && layer.speed === STEREO_TRACE_LAYER_DEFAULTS.speed
    && layer.smoothing === STEREO_TRACE_LAYER_DEFAULTS.smoothing
    && layer.trail === STEREO_TRACE_LAYER_DEFAULTS.trail
    && layer.glow === STEREO_TRACE_LAYER_DEFAULTS.glow
    && layer.showGraticule === STEREO_TRACE_LAYER_DEFAULTS.showGraticule
    && layer.scale === STEREO_TRACE_LAYER_DEFAULTS.scale
    && layer.offsetX === STEREO_TRACE_LAYER_DEFAULTS.offsetX
    && layer.offsetY === STEREO_TRACE_LAYER_DEFAULTS.offsetY
    && layer.rotation === STEREO_TRACE_LAYER_DEFAULTS.rotation
  )
}

export function stereoTraceLayersMatch(a: StereoTraceLayer, b: StereoTraceLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.size === b.size
    && a.primaryColor === b.primaryColor
    && a.secondaryColor === b.secondaryColor
    && a.amplitude === b.amplitude
    && a.speed === b.speed
    && a.smoothing === b.smoothing
    && a.trail === b.trail
    && a.glow === b.glow
    && a.showGraticule === b.showGraticule
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
  )
}
