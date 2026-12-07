import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

export interface StarsLayer extends BaseLayer {
  type: 'stars'
  /** How many stars are active (0–1). */
  density: number
  /** Base star size (0–1). */
  size: number
  /** Forward flight rate through the field (0–1). */
  speed: number
  /** Hyperspace streak intensity (0 = soft fly-through, 1 = long trails). */
  warp: number
  /** Soft glow intensity (0–1). */
  glow: number
  /** How strongly live audio breathes the field (0–1). */
  audioReactive: number
  /** Tint color. */
  color: string
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Shared slider / clamp ranges for Stars numeric params. */
export const STARS_PARAM_RANGES = {
  density: { min: 0, max: 1, step: 0.01 },
  size: { min: 0.05, max: 1, step: 0.01 },
  speed: { min: 0, max: 1, step: 0.01 },
  warp: { min: 0, max: 1, step: 0.01 },
  glow: { min: 0, max: 1, step: 0.01 },
  audioReactive: { min: 0, max: 1, step: 0.01 },
  scale: { min: 0.25, max: 2, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
} as const

export type StarsParamRangeKey = keyof typeof STARS_PARAM_RANGES

export function clampStarsParam(key: StarsParamRangeKey, value: number): number {
  const { min, max } = STARS_PARAM_RANGES[key]
  return Math.min(max, Math.max(min, value))
}

export const STARS_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Stars',
  visible: true,
  opacity: 1,
  density: 0.75,
  size: 0.42,
  speed: 0,
  warp: 0.15,
  glow: 0.7,
  audioReactive: 0.3,
  color: '#eef3ff',
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

/** Hard cap for star pool — dense deep-sky field within studio perf budget. */
export const STARS_MAX_COUNT = 2200

/** Stars has no audio/timeline param modulation UI (breath is baked in). */
export const STARS_LAYER_PARAM_KEYS: LayerParamKey[] = []

export const STARS_LAYER_LABEL = 'Stars'

export function createStarsLayer(partial?: Partial<StarsLayer>): StarsLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? STARS_LAYER_DEFAULTS.name),
    type: 'stars',
    visible: partial?.visible ?? STARS_LAYER_DEFAULTS.visible,
    opacity: clampStarsParam('opacity', partial?.opacity ?? STARS_LAYER_DEFAULTS.opacity),
    locked: partial?.locked ?? STARS_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    density: clampStarsParam('density', partial?.density ?? STARS_LAYER_DEFAULTS.density),
    size: clampStarsParam('size', partial?.size ?? STARS_LAYER_DEFAULTS.size),
    speed: clampStarsParam('speed', partial?.speed ?? STARS_LAYER_DEFAULTS.speed),
    warp: clampStarsParam('warp', partial?.warp ?? STARS_LAYER_DEFAULTS.warp),
    glow: clampStarsParam('glow', partial?.glow ?? STARS_LAYER_DEFAULTS.glow),
    audioReactive: clampStarsParam(
      'audioReactive',
      partial?.audioReactive ?? STARS_LAYER_DEFAULTS.audioReactive,
    ),
    color: partial?.color ?? STARS_LAYER_DEFAULTS.color,
    offsetX: clampStarsParam('offsetX', partial?.offsetX ?? STARS_LAYER_DEFAULTS.offsetX),
    offsetY: clampStarsParam('offsetY', partial?.offsetY ?? STARS_LAYER_DEFAULTS.offsetY),
    scale: clampStarsParam('scale', partial?.scale ?? STARS_LAYER_DEFAULTS.scale),
    rotation: clampStarsParam('rotation', partial?.rotation ?? STARS_LAYER_DEFAULTS.rotation),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetStarsToFactory(layer: StarsLayer): StarsLayer {
  return createStarsLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isStarsAtFactoryDefaults(layer: StarsLayer): boolean {
  return (
    layer.visible === STARS_LAYER_DEFAULTS.visible
    && layer.opacity === STARS_LAYER_DEFAULTS.opacity
    && layer.locked === STARS_LAYER_DEFAULTS.locked
    && layer.density === STARS_LAYER_DEFAULTS.density
    && layer.size === STARS_LAYER_DEFAULTS.size
    && layer.speed === STARS_LAYER_DEFAULTS.speed
    && layer.warp === STARS_LAYER_DEFAULTS.warp
    && layer.glow === STARS_LAYER_DEFAULTS.glow
    && layer.audioReactive === STARS_LAYER_DEFAULTS.audioReactive
    && layer.color === STARS_LAYER_DEFAULTS.color
    && layer.scale === STARS_LAYER_DEFAULTS.scale
    && layer.offsetX === STARS_LAYER_DEFAULTS.offsetX
    && layer.offsetY === STARS_LAYER_DEFAULTS.offsetY
    && layer.rotation === STARS_LAYER_DEFAULTS.rotation
  )
}

export function starsLayersMatch(a: StarsLayer, b: StarsLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.density === b.density
    && a.size === b.size
    && a.speed === b.speed
    && a.warp === b.warp
    && a.glow === b.glow
    && a.audioReactive === b.audioReactive
    && a.color === b.color
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
  )
}
