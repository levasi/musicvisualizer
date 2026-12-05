import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

export interface SnowLayer extends BaseLayer {
  type: 'snow'
  /** How many flakes are active (0–1). */
  density: number
  /** Base flake size (0–1). */
  size: number
  /** Fall / flutter rate (0–1). */
  speed: number
  /** Lateral wind drift (-1 left … 1 right). */
  wind: number
  /** How much flakes wobble sideways (0 = straight fall, 1 = strong sway). */
  sway: number
  /** Soft glow intensity (0–1). */
  glow: number
  /** Tint color. */
  color: string
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Shared slider / clamp ranges for Snow numeric params. */
export const SNOW_PARAM_RANGES = {
  density: { min: 0, max: 1, step: 0.01 },
  size: { min: 0.05, max: 1, step: 0.01 },
  speed: { min: 0, max: 1, step: 0.01 },
  wind: { min: -1, max: 1, step: 0.01 },
  sway: { min: 0, max: 1, step: 0.01 },
  glow: { min: 0, max: 1, step: 0.01 },
  scale: { min: 0.25, max: 2, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
} as const

export type SnowParamRangeKey = keyof typeof SNOW_PARAM_RANGES

export function clampSnowParam(key: SnowParamRangeKey, value: number): number {
  const { min, max } = SNOW_PARAM_RANGES[key]
  return Math.min(max, Math.max(min, value))
}

export const SNOW_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Snow',
  visible: true,
  opacity: 0.92,
  density: 0.48,
  size: 0.52,
  speed: 0.38,
  wind: 0.18,
  sway: 0.55,
  glow: 0.42,
  color: '#f2f7ff',
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

/** Hard cap for flake pool — keeps preview/export within studio perf budget. */
export const SNOW_MAX_COUNT = 280

/** Snow has no audio/timeline param modulation UI. */
export const SNOW_LAYER_PARAM_KEYS: LayerParamKey[] = []

export const SNOW_LAYER_LABEL = 'Snow'

export function createSnowLayer(partial?: Partial<SnowLayer>): SnowLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? SNOW_LAYER_DEFAULTS.name),
    type: 'snow',
    visible: partial?.visible ?? SNOW_LAYER_DEFAULTS.visible,
    opacity: clampSnowParam('opacity', partial?.opacity ?? SNOW_LAYER_DEFAULTS.opacity),
    locked: partial?.locked ?? SNOW_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    density: clampSnowParam('density', partial?.density ?? SNOW_LAYER_DEFAULTS.density),
    size: clampSnowParam('size', partial?.size ?? SNOW_LAYER_DEFAULTS.size),
    speed: clampSnowParam('speed', partial?.speed ?? SNOW_LAYER_DEFAULTS.speed),
    wind: clampSnowParam('wind', partial?.wind ?? SNOW_LAYER_DEFAULTS.wind),
    sway: clampSnowParam('sway', partial?.sway ?? SNOW_LAYER_DEFAULTS.sway),
    glow: clampSnowParam('glow', partial?.glow ?? SNOW_LAYER_DEFAULTS.glow),
    color: partial?.color ?? SNOW_LAYER_DEFAULTS.color,
    offsetX: clampSnowParam('offsetX', partial?.offsetX ?? SNOW_LAYER_DEFAULTS.offsetX),
    offsetY: clampSnowParam('offsetY', partial?.offsetY ?? SNOW_LAYER_DEFAULTS.offsetY),
    scale: clampSnowParam('scale', partial?.scale ?? SNOW_LAYER_DEFAULTS.scale),
    rotation: clampSnowParam('rotation', partial?.rotation ?? SNOW_LAYER_DEFAULTS.rotation),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetSnowToFactory(layer: SnowLayer): SnowLayer {
  return createSnowLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isSnowAtFactoryDefaults(layer: SnowLayer): boolean {
  return (
    layer.visible === SNOW_LAYER_DEFAULTS.visible
    && layer.opacity === SNOW_LAYER_DEFAULTS.opacity
    && layer.locked === SNOW_LAYER_DEFAULTS.locked
    && layer.density === SNOW_LAYER_DEFAULTS.density
    && layer.size === SNOW_LAYER_DEFAULTS.size
    && layer.speed === SNOW_LAYER_DEFAULTS.speed
    && layer.wind === SNOW_LAYER_DEFAULTS.wind
    && layer.sway === SNOW_LAYER_DEFAULTS.sway
    && layer.glow === SNOW_LAYER_DEFAULTS.glow
    && layer.color === SNOW_LAYER_DEFAULTS.color
    && layer.scale === SNOW_LAYER_DEFAULTS.scale
    && layer.offsetX === SNOW_LAYER_DEFAULTS.offsetX
    && layer.offsetY === SNOW_LAYER_DEFAULTS.offsetY
    && layer.rotation === SNOW_LAYER_DEFAULTS.rotation
  )
}

export function snowLayersMatch(a: SnowLayer, b: SnowLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.density === b.density
    && a.size === b.size
    && a.speed === b.speed
    && a.wind === b.wind
    && a.sway === b.sway
    && a.glow === b.glow
    && a.color === b.color
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
  )
}
