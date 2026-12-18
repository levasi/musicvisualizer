import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

/** The main three.js light types; one per layer (stack layers to mix them). */
export const LIGHTS3D_TYPES = [
  'ambient',
  'hemisphere',
  'directional',
  'point',
  'spot',
  'rectArea',
] as const

export type Lights3DType = (typeof LIGHTS3D_TYPES)[number]

export const LIGHTS3D_TYPE_LABELS: Record<Lights3DType, string> = {
  ambient: 'Ambient',
  hemisphere: 'Hemisphere',
  directional: 'Directional',
  point: 'Point',
  spot: 'Spot',
  rectArea: 'Rect area',
}

/** Types that place several individual lights (the others light the whole stage at once). */
export const LIGHTS3D_COUNTED_TYPES: readonly Lights3DType[] = ['point', 'spot', 'rectArea']

/**
 * `full`: lit wall + floor. `lightOnly`: no visible surfaces, only the light they catch, added onto
 * the layers below. `none`: just the light sources (glows, spot beams, panels).
 */
export const LIGHTS3D_STAGES = ['full', 'lightOnly', 'none'] as const
export type Lights3DStage = (typeof LIGHTS3D_STAGES)[number]

export const LIGHTS3D_STAGE_LABELS: Record<Lights3DStage, string> = {
  full: 'Wall + floor',
  lightOnly: 'Light pools only',
  none: 'None',
}

/** Types with nothing visible of their own: without surfaces to light they draw nothing. */
export const LIGHTS3D_SOURCELESS_TYPES: readonly Lights3DType[] = ['ambient', 'hemisphere', 'directional']

export const LIGHTS3D_COLOR_MODES = ['single', 'rainbow'] as const
export type Lights3DColorMode = (typeof LIGHTS3D_COLOR_MODES)[number]

/**
 * A small three.js stage (back wall + floor) lit by one kind of light. Light motion is a
 * pure function of elapsed time, so preview, seeking and export match.
 */
export interface Lights3DLayer extends BaseLayer {
  type: 'lights3d'
  lightType: Lights3DType
  stage: Lights3DStage
  /** Number of lights for point / spot / rect area (1–6). */
  count: number
  /** Light strength (0–2, 1 = normal). Audio / timeline animatable. */
  intensity: number
  /** How fast the lights move (0–1). Audio / timeline animatable. */
  speed: number
  /** How far they travel or sweep (0–1). */
  sweep: number
  /** Spot cone angle, rect panel size, point light reach (0–1). */
  spread: number
  /** Visible glow at each light source, and the haze cone of spot lights (0–1). */
  glow: number
  colorMode: Lights3DColorMode
  /** Light colour (single mode); hemisphere sky colour. */
  color: string
  /** Hemisphere ground colour. */
  groundColor: string
  /** Wall and floor colour. */
  surfaceColor: string
  /** Wall and floor shininess: 0 = matte, 1 = glossy (0–1). */
  gloss: number
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Slider / clamp ranges; `animate: true` makes a param audio / timeline animatable. */
export const LIGHTS3D_PARAM_RANGES = {
  count: { min: 1, max: 6, step: 1 },
  intensity: { min: 0, max: 2, step: 0.01, animate: true },
  speed: { min: 0, max: 1, step: 0.01, animate: true },
  sweep: { min: 0, max: 1, step: 0.01 },
  spread: { min: 0, max: 1, step: 0.01 },
  glow: { min: 0, max: 1, step: 0.01, animate: true },
  gloss: { min: 0, max: 1, step: 0.01 },
  scale: { min: 0.25, max: 2, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
} as const

export type Lights3DParamRangeKey = keyof typeof LIGHTS3D_PARAM_RANGES

export function clampLights3DParam(key: Lights3DParamRangeKey, value: number): number {
  const { min, max } = LIGHTS3D_PARAM_RANGES[key]
  const clamped = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))
  return key === 'count' ? Math.round(clamped) : clamped
}

export const LIGHTS3D_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Lights',
  visible: true,
  opacity: 1,
  lightType: 'spot' as Lights3DType,
  stage: 'full' as Lights3DStage,
  count: 3,
  intensity: 1,
  speed: 0.3,
  sweep: 0.5,
  spread: 0.4,
  glow: 0.5,
  colorMode: 'rainbow' as Lights3DColorMode,
  color: '#ffd9a8',
  groundColor: '#1d2440',
  surfaceColor: '#2a2a33',
  gloss: 0.45,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

/** Builtin modulation keys; intensity / speed / glow animate through their range entries. */
export const LIGHTS3D_LAYER_PARAM_KEYS: LayerParamKey[] = []

export const LIGHTS3D_LAYER_LABEL = 'Lights'

function resolveLightType(value: unknown): Lights3DType {
  return LIGHTS3D_TYPES.includes(value as Lights3DType)
    ? (value as Lights3DType)
    : LIGHTS3D_LAYER_DEFAULTS.lightType
}

function resolveStage(value: unknown): Lights3DStage {
  return LIGHTS3D_STAGES.includes(value as Lights3DStage)
    ? (value as Lights3DStage)
    : LIGHTS3D_LAYER_DEFAULTS.stage
}

function resolveColorMode(value: unknown): Lights3DColorMode {
  return LIGHTS3D_COLOR_MODES.includes(value as Lights3DColorMode)
    ? (value as Lights3DColorMode)
    : LIGHTS3D_LAYER_DEFAULTS.colorMode
}

export function createLights3DLayer(partial?: Partial<Lights3DLayer>): Lights3DLayer {
  const d = LIGHTS3D_LAYER_DEFAULTS
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? d.name),
    type: 'lights3d',
    visible: partial?.visible ?? d.visible,
    opacity: clampLights3DParam('opacity', partial?.opacity ?? d.opacity),
    locked: partial?.locked ?? d.locked,
    ...resolveLayerAxisScale(partial),
    lightType: resolveLightType(partial?.lightType),
    stage: resolveStage(partial?.stage),
    count: clampLights3DParam('count', partial?.count ?? d.count),
    intensity: clampLights3DParam('intensity', partial?.intensity ?? d.intensity),
    speed: clampLights3DParam('speed', partial?.speed ?? d.speed),
    sweep: clampLights3DParam('sweep', partial?.sweep ?? d.sweep),
    spread: clampLights3DParam('spread', partial?.spread ?? d.spread),
    glow: clampLights3DParam('glow', partial?.glow ?? d.glow),
    colorMode: resolveColorMode(partial?.colorMode),
    color: partial?.color ?? d.color,
    groundColor: partial?.groundColor ?? d.groundColor,
    surfaceColor: partial?.surfaceColor ?? d.surfaceColor,
    gloss: clampLights3DParam('gloss', partial?.gloss ?? d.gloss),
    offsetX: clampLights3DParam('offsetX', partial?.offsetX ?? d.offsetX),
    offsetY: clampLights3DParam('offsetY', partial?.offsetY ?? d.offsetY),
    scale: clampLights3DParam('scale', partial?.scale ?? d.scale),
    rotation: clampLights3DParam('rotation', partial?.rotation ?? d.rotation),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetLights3DToFactory(layer: Lights3DLayer): Lights3DLayer {
  return createLights3DLayer({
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
  'lightType',
  'stage',
  'count',
  'intensity',
  'speed',
  'sweep',
  'spread',
  'glow',
  'colorMode',
  'color',
  'groundColor',
  'surfaceColor',
  'gloss',
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
] as const satisfies ReadonlyArray<keyof Lights3DLayer & keyof typeof LIGHTS3D_LAYER_DEFAULTS>

export function isLights3DAtFactoryDefaults(layer: Lights3DLayer): boolean {
  return COMPARED_KEYS.every((key) => layer[key] === LIGHTS3D_LAYER_DEFAULTS[key])
}

export function lights3dLayersMatch(a: Lights3DLayer, b: Lights3DLayer): boolean {
  return COMPARED_KEYS.every((key) => a[key] === b[key])
}
