import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

export interface MistLayer extends BaseLayer {
  type: 'mist'
  /** How many fog puffs are active (0–1). */
  density: number
  /** Base puff size (0–1). */
  size: number
  /** Drift rate (0–1). */
  speed: number
  /** Lateral wind drift (-1 left … 1 right). */
  wind: number
  /** Vertical coverage: 0 = low ground fog band, 1 = fills the frame. */
  height: number
  /** Edge falloff of each puff (0 = defined wisps, 1 = very diffuse). */
  softness: number
  /** Fog thickness (0–2, 1 = normal). Audio/timeline animatable via `intensity`. */
  thickness: number
  /** Tint color. */
  color: string
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Shared slider / clamp ranges for Mist numeric params. */
export const MIST_PARAM_RANGES = {
  density: { min: 0, max: 1, step: 0.01 },
  size: { min: 0.05, max: 1, step: 0.01 },
  speed: { min: 0, max: 1, step: 0.01 },
  wind: { min: -1, max: 1, step: 0.01 },
  height: { min: 0, max: 1, step: 0.01 },
  softness: { min: 0, max: 1, step: 0.01 },
  thickness: { min: 0, max: 2, step: 0.01 },
  scale: { min: 0.25, max: 2, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
} as const

export type MistParamRangeKey = keyof typeof MIST_PARAM_RANGES

export function clampMistParam(key: MistParamRangeKey, value: number): number {
  const { min, max } = MIST_PARAM_RANGES[key]
  return Math.min(max, Math.max(min, value))
}

export const MIST_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Mist',
  visible: true,
  opacity: 0.85,
  density: 0.55,
  size: 0.5,
  speed: 0.3,
  wind: 0.25,
  height: 0.45,
  softness: 0.6,
  thickness: 1,
  color: '#dfe7f2',
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

/**
 * Maps shared `intensity` modulation to thickness: change amount 1 swings up to
 * +1 thickness, so pulses swell smoothly instead of clipping at the range limit.
 */
export const MIST_THICKNESS_MOD_GAIN = 2

/** Puff count at 100% density — large soft sprites, so a small pool fills the frame. */
export const MIST_MAX_COUNT = 72

/** `intensity` drives mist thickness (audio / timeline animatable). */
export const MIST_LAYER_PARAM_KEYS: LayerParamKey[] = ['intensity']

export const MIST_LAYER_LABEL = 'Mist'

export function createMistLayer(partial?: Partial<MistLayer>): MistLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? MIST_LAYER_DEFAULTS.name),
    type: 'mist',
    visible: partial?.visible ?? MIST_LAYER_DEFAULTS.visible,
    opacity: clampMistParam('opacity', partial?.opacity ?? MIST_LAYER_DEFAULTS.opacity),
    locked: partial?.locked ?? MIST_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    density: clampMistParam('density', partial?.density ?? MIST_LAYER_DEFAULTS.density),
    size: clampMistParam('size', partial?.size ?? MIST_LAYER_DEFAULTS.size),
    speed: clampMistParam('speed', partial?.speed ?? MIST_LAYER_DEFAULTS.speed),
    wind: clampMistParam('wind', partial?.wind ?? MIST_LAYER_DEFAULTS.wind),
    height: clampMistParam('height', partial?.height ?? MIST_LAYER_DEFAULTS.height),
    softness: clampMistParam('softness', partial?.softness ?? MIST_LAYER_DEFAULTS.softness),
    thickness: clampMistParam('thickness', partial?.thickness ?? MIST_LAYER_DEFAULTS.thickness),
    color: partial?.color ?? MIST_LAYER_DEFAULTS.color,
    offsetX: clampMistParam('offsetX', partial?.offsetX ?? MIST_LAYER_DEFAULTS.offsetX),
    offsetY: clampMistParam('offsetY', partial?.offsetY ?? MIST_LAYER_DEFAULTS.offsetY),
    scale: clampMistParam('scale', partial?.scale ?? MIST_LAYER_DEFAULTS.scale),
    rotation: clampMistParam('rotation', partial?.rotation ?? MIST_LAYER_DEFAULTS.rotation),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetMistToFactory(layer: MistLayer): MistLayer {
  return createMistLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isMistAtFactoryDefaults(layer: MistLayer): boolean {
  return (
    layer.visible === MIST_LAYER_DEFAULTS.visible
    && layer.opacity === MIST_LAYER_DEFAULTS.opacity
    && layer.locked === MIST_LAYER_DEFAULTS.locked
    && layer.density === MIST_LAYER_DEFAULTS.density
    && layer.size === MIST_LAYER_DEFAULTS.size
    && layer.speed === MIST_LAYER_DEFAULTS.speed
    && layer.wind === MIST_LAYER_DEFAULTS.wind
    && layer.height === MIST_LAYER_DEFAULTS.height
    && layer.softness === MIST_LAYER_DEFAULTS.softness
    && layer.thickness === MIST_LAYER_DEFAULTS.thickness
    && layer.color === MIST_LAYER_DEFAULTS.color
    && layer.scale === MIST_LAYER_DEFAULTS.scale
    && layer.offsetX === MIST_LAYER_DEFAULTS.offsetX
    && layer.offsetY === MIST_LAYER_DEFAULTS.offsetY
    && layer.rotation === MIST_LAYER_DEFAULTS.rotation
  )
}

export function mistLayersMatch(a: MistLayer, b: MistLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.density === b.density
    && a.size === b.size
    && a.speed === b.speed
    && a.wind === b.wind
    && a.height === b.height
    && a.softness === b.softness
    && a.thickness === b.thickness
    && a.color === b.color
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
  )
}
