import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

/** Rainbow cycles hues over time; custom rotates through the three picked colors. */
export type DiscoLightsColorMode = 'rainbow' | 'custom'

export const DISCO_LIGHTS_COLOR_MODES: ReadonlyArray<{ id: DiscoLightsColorMode; label: string }> = [
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'custom', label: 'Custom' },
]

export interface DiscoLightsLayer extends BaseLayer {
  type: 'discoLights'
  /** Number of light fixtures. */
  count: number
  /** Sweep / roam speed (0–1). */
  speed: number
  /** Beam width (0–1). */
  spread: number
  /** How far beams swing from vertical (0–1). */
  sweep: number
  /** Light brightness (0–2, 1 = normal). Audio/timeline animatable via `intensity`. */
  brightness: number
  colorMode: DiscoLightsColorMode
  colorA: string
  colorB: string
  colorC: string
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Shared slider / clamp ranges; `animate: true` makes a param audio / timeline animatable. */
export const DISCO_LIGHTS_PARAM_RANGES = {
  count: { min: 1, max: 12, step: 1 },
  speed: { min: 0, max: 1, step: 0.01 },
  spread: { min: 0.05, max: 1, step: 0.01, animate: true },
  sweep: { min: 0, max: 1, step: 0.01 },
  brightness: { min: 0, max: 2, step: 0.01 },
  scale: { min: 0.25, max: 2, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
} as const

export type DiscoLightsParamRangeKey = keyof typeof DISCO_LIGHTS_PARAM_RANGES

export function clampDiscoLightsParam(key: DiscoLightsParamRangeKey, value: number): number {
  const { min, max } = DISCO_LIGHTS_PARAM_RANGES[key]
  const clamped = Math.min(max, Math.max(min, value))
  return key === 'count' ? Math.round(clamped) : clamped
}

export const DISCO_LIGHTS_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Disco Lights',
  visible: true,
  opacity: 0.9,
  count: 6,
  speed: 0.4,
  spread: 0.4,
  sweep: 0.6,
  brightness: 1,
  colorMode: 'rainbow' as DiscoLightsColorMode,
  colorA: '#ff2bd6',
  colorB: '#2bd9ff',
  colorC: '#ffe14d',
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

/** Shared `intensity` modulation → brightness swing (change amount 1 ≈ +1 brightness). */
export const DISCO_LIGHTS_BRIGHTNESS_MOD_GAIN = 2

/** `intensity` drives disco light brightness (audio / timeline animatable). */
export const DISCO_LIGHTS_LAYER_PARAM_KEYS: LayerParamKey[] = ['intensity']

export const DISCO_LIGHTS_LAYER_LABEL = 'Disco Lights'

function pickColorMode(value: unknown): DiscoLightsColorMode {
  return DISCO_LIGHTS_COLOR_MODES.some((m) => m.id === value)
    ? (value as DiscoLightsColorMode)
    : DISCO_LIGHTS_LAYER_DEFAULTS.colorMode
}

export function createDiscoLightsLayer(partial?: Partial<DiscoLightsLayer>): DiscoLightsLayer {
  const d = DISCO_LIGHTS_LAYER_DEFAULTS
  const num = (key: DiscoLightsParamRangeKey, value: number | undefined, fallback: number) =>
    clampDiscoLightsParam(key, typeof value === 'number' && Number.isFinite(value) ? value : fallback)
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? d.name),
    type: 'discoLights',
    visible: partial?.visible ?? d.visible,
    opacity: num('opacity', partial?.opacity, d.opacity),
    locked: partial?.locked ?? d.locked,
    ...resolveLayerAxisScale(partial),
    count: num('count', partial?.count, d.count),
    speed: num('speed', partial?.speed, d.speed),
    spread: num('spread', partial?.spread, d.spread),
    sweep: num('sweep', partial?.sweep, d.sweep),
    brightness: num('brightness', partial?.brightness, d.brightness),
    colorMode: pickColorMode(partial?.colorMode),
    colorA: partial?.colorA ?? d.colorA,
    colorB: partial?.colorB ?? d.colorB,
    colorC: partial?.colorC ?? d.colorC,
    offsetX: num('offsetX', partial?.offsetX, d.offsetX),
    offsetY: num('offsetY', partial?.offsetY, d.offsetY),
    scale: num('scale', partial?.scale, d.scale),
    rotation: num('rotation', partial?.rotation, d.rotation),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetDiscoLightsToFactory(layer: DiscoLightsLayer): DiscoLightsLayer {
  return createDiscoLightsLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

/** Fields compared for factory / baseline matching. */
const COMPARED_KEYS = [
  'visible',
  'opacity',
  'locked',
  'count',
  'speed',
  'spread',
  'sweep',
  'brightness',
  'colorMode',
  'colorA',
  'colorB',
  'colorC',
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
] as const satisfies ReadonlyArray<keyof DiscoLightsLayer & keyof typeof DISCO_LIGHTS_LAYER_DEFAULTS>

export function isDiscoLightsAtFactoryDefaults(layer: DiscoLightsLayer): boolean {
  return COMPARED_KEYS.every((key) => layer[key] === DISCO_LIGHTS_LAYER_DEFAULTS[key])
}

export function discoLightsLayersMatch(a: DiscoLightsLayer, b: DiscoLightsLayer): boolean {
  return COMPARED_KEYS.every((key) => a[key] === b[key])
}
