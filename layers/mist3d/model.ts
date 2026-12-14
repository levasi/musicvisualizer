import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

/** Volumetric-looking fog rendered with three.js: the camera travels through a field of noise billboards. */
export interface Mist3DLayer extends BaseLayer {
  type: 'mist3d'
  /** How many fog billboards are active (0–1). */
  density: number
  /** Billboard size (0–1). */
  size: number
  /** Forward travel through the fog (0–1). */
  speed: number
  /** Lateral wind drift (-1 left … 1 right). */
  wind: number
  /** Vertical extent: 0 = low ground fog, 1 = fog towers over the camera. */
  height: number
  /** How fast and how wispy the noise churns (0–1). */
  turbulence: number
  /** Backlight glowing through the fog at the center of the frame (0–1). */
  glow: number
  /** Fog thickness (0–2, 1 = normal). Audio/timeline animatable via `intensity`. */
  thickness: number
  /** Tint color. */
  color: string
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Shared slider / clamp ranges for Mist 3D numeric params. */
export const MIST3D_PARAM_RANGES = {
  density: { min: 0, max: 1, step: 0.01 },
  size: { min: 0.05, max: 1, step: 0.01 },
  speed: { min: 0, max: 1, step: 0.01 },
  wind: { min: -1, max: 1, step: 0.01 },
  height: { min: 0, max: 1, step: 0.01 },
  turbulence: { min: 0, max: 1, step: 0.01 },
  glow: { min: 0, max: 1, step: 0.01 },
  thickness: { min: 0, max: 2, step: 0.01 },
  scale: { min: 0.25, max: 2, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
} as const

export type Mist3DParamRangeKey = keyof typeof MIST3D_PARAM_RANGES

export function clampMist3DParam(key: Mist3DParamRangeKey, value: number): number {
  const { min, max } = MIST3D_PARAM_RANGES[key]
  return Math.min(max, Math.max(min, value))
}

export const MIST3D_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Mist 3D',
  visible: true,
  opacity: 0.9,
  density: 0.6,
  size: 0.5,
  speed: 0.25,
  wind: 0.15,
  height: 0.35,
  turbulence: 0.4,
  glow: 0.35,
  thickness: 1,
  color: '#d9e2ee',
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

/** `intensity` modulation amount 1 swings thickness by up to +1. */
export const MIST3D_THICKNESS_MOD_GAIN = 2

/** Billboard count at 100% density. Each one is a full noise shader quad, so keep it modest. */
export const MIST3D_MAX_COUNT = 160

/** `intensity` drives fog thickness (audio / timeline animatable). */
export const MIST3D_LAYER_PARAM_KEYS: LayerParamKey[] = ['intensity']

export const MIST3D_LAYER_LABEL = 'Mist 3D'

export function createMist3DLayer(partial?: Partial<Mist3DLayer>): Mist3DLayer {
  const d = MIST3D_LAYER_DEFAULTS
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? d.name),
    type: 'mist3d',
    visible: partial?.visible ?? d.visible,
    opacity: clampMist3DParam('opacity', partial?.opacity ?? d.opacity),
    locked: partial?.locked ?? d.locked,
    ...resolveLayerAxisScale(partial),
    density: clampMist3DParam('density', partial?.density ?? d.density),
    size: clampMist3DParam('size', partial?.size ?? d.size),
    speed: clampMist3DParam('speed', partial?.speed ?? d.speed),
    wind: clampMist3DParam('wind', partial?.wind ?? d.wind),
    height: clampMist3DParam('height', partial?.height ?? d.height),
    turbulence: clampMist3DParam('turbulence', partial?.turbulence ?? d.turbulence),
    glow: clampMist3DParam('glow', partial?.glow ?? d.glow),
    thickness: clampMist3DParam('thickness', partial?.thickness ?? d.thickness),
    color: partial?.color ?? d.color,
    offsetX: clampMist3DParam('offsetX', partial?.offsetX ?? d.offsetX),
    offsetY: clampMist3DParam('offsetY', partial?.offsetY ?? d.offsetY),
    scale: clampMist3DParam('scale', partial?.scale ?? d.scale),
    rotation: clampMist3DParam('rotation', partial?.rotation ?? d.rotation),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetMist3DToFactory(layer: Mist3DLayer): Mist3DLayer {
  return createMist3DLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

const COMPARED_KEYS = [
  'visible',
  'opacity',
  'locked',
  'density',
  'size',
  'speed',
  'wind',
  'height',
  'turbulence',
  'glow',
  'thickness',
  'color',
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
] as const satisfies ReadonlyArray<keyof Mist3DLayer & keyof typeof MIST3D_LAYER_DEFAULTS>

export function isMist3DAtFactoryDefaults(layer: Mist3DLayer): boolean {
  return COMPARED_KEYS.every((key) => layer[key] === MIST3D_LAYER_DEFAULTS[key])
}

export function mist3dLayersMatch(a: Mist3DLayer, b: Mist3DLayer): boolean {
  return COMPARED_KEYS.every((key) => a[key] === b[key])
}
