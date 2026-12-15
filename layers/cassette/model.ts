import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'
import {
  DEFAULT_CASSETTE_STYLE_ID,
  isCassetteStyleId,
} from '@/layers/cassette/styles'

/** Soft cap for cassette label fields (keeps text inside the sticker area). */
export const CASSETTE_LABEL_MAX_LENGTH = 48

export function clampCassetteLabel(value: string | undefined | null): string {
  if (!value) return ''
  return value.replace(/\s+/g, ' ').trimStart().slice(0, CASSETTE_LABEL_MAX_LENGTH)
}

export interface CassetteLayer extends BaseLayer {
  type: 'cassette'
  /** Built-in cassette artwork id. */
  styleId: string
  /** Song / track title written on the cassette label. */
  title: string
  /** Artist / author written on the cassette label. */
  author: string
  /** Art-local X offset for the title line. */
  titleOffsetX: number
  /** Art-local Y offset for the title line. */
  titleOffsetY: number
  /** Art-local X offset for the author line. */
  authorOffsetX: number
  /** Art-local Y offset for the author line. */
  authorOffsetY: number
  /** Label text color (#rrggbb) for title and author. */
  textColor: string
  /** Float strength: how strongly live audio bobs / tilts the cassette (0–1). */
  audioReactive: number
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Shared slider / clamp ranges for Cassette numeric params. */
export const CASSETTE_PARAM_RANGES = {
  audioReactive: { min: 0, max: 1, step: 0.01 },
  scale: { min: 0.1, max: 2.5, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
  titleOffsetX: { min: -50, max: 50, step: 0.5 },
  titleOffsetY: { min: -40, max: 50, step: 0.5 },
  authorOffsetX: { min: -50, max: 50, step: 0.5 },
  authorOffsetY: { min: -40, max: 50, step: 0.5 },
} as const

export type CassetteParamRangeKey = keyof typeof CASSETTE_PARAM_RANGES

export function clampCassetteParam(key: CassetteParamRangeKey, value: number): number {
  const { min, max } = CASSETTE_PARAM_RANGES[key]
  return Math.min(max, Math.max(min, value))
}

export function resolveCassetteStyleId(value: string | undefined | null): string {
  if (value && isCassetteStyleId(value)) return value
  return DEFAULT_CASSETTE_STYLE_ID
}

export const CASSETTE_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Cassette',
  visible: true,
  opacity: 1,
  styleId: DEFAULT_CASSETTE_STYLE_ID,
  title: 'Future bass drop',
  author: 'Alex Morgan',
  titleOffsetX: 0,
  titleOffsetY: 0,
  authorOffsetX: 0,
  authorOffsetY: 0,
  textColor: '#12181c',
  audioReactive: 0.03,
  offsetX: 0,
  offsetY: 0,
  scale: 0.55,
  rotation: 0,
} as const

/** Cassette has no audio/timeline param modulation UI (motion is baked in). */
export const CASSETTE_LAYER_PARAM_KEYS: LayerParamKey[] = []

export const CASSETTE_LAYER_LABEL = 'Cassette'

export function createCassetteLayer(partial?: Partial<CassetteLayer>): CassetteLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? CASSETTE_LAYER_DEFAULTS.name),
    type: 'cassette',
    visible: partial?.visible ?? CASSETTE_LAYER_DEFAULTS.visible,
    opacity: clampCassetteParam('opacity', partial?.opacity ?? CASSETTE_LAYER_DEFAULTS.opacity),
    locked: partial?.locked ?? CASSETTE_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    styleId: resolveCassetteStyleId(partial?.styleId ?? CASSETTE_LAYER_DEFAULTS.styleId),
    title: clampCassetteLabel(partial?.title ?? CASSETTE_LAYER_DEFAULTS.title),
    author: clampCassetteLabel(partial?.author ?? CASSETTE_LAYER_DEFAULTS.author),
    titleOffsetX: clampCassetteParam(
      'titleOffsetX',
      partial?.titleOffsetX ?? CASSETTE_LAYER_DEFAULTS.titleOffsetX,
    ),
    titleOffsetY: clampCassetteParam(
      'titleOffsetY',
      partial?.titleOffsetY ?? CASSETTE_LAYER_DEFAULTS.titleOffsetY,
    ),
    authorOffsetX: clampCassetteParam(
      'authorOffsetX',
      partial?.authorOffsetX ?? CASSETTE_LAYER_DEFAULTS.authorOffsetX,
    ),
    authorOffsetY: clampCassetteParam(
      'authorOffsetY',
      partial?.authorOffsetY ?? CASSETTE_LAYER_DEFAULTS.authorOffsetY,
    ),
    textColor: partial?.textColor ?? CASSETTE_LAYER_DEFAULTS.textColor,
    audioReactive: clampCassetteParam(
      'audioReactive',
      partial?.audioReactive ?? CASSETTE_LAYER_DEFAULTS.audioReactive,
    ),
    offsetX: clampCassetteParam('offsetX', partial?.offsetX ?? CASSETTE_LAYER_DEFAULTS.offsetX),
    offsetY: clampCassetteParam('offsetY', partial?.offsetY ?? CASSETTE_LAYER_DEFAULTS.offsetY),
    scale: clampCassetteParam('scale', partial?.scale ?? CASSETTE_LAYER_DEFAULTS.scale),
    rotation: clampCassetteParam('rotation', partial?.rotation ?? CASSETTE_LAYER_DEFAULTS.rotation),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetCassetteToFactory(layer: CassetteLayer): CassetteLayer {
  return createCassetteLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isCassetteAtFactoryDefaults(layer: CassetteLayer): boolean {
  return (
    layer.visible === CASSETTE_LAYER_DEFAULTS.visible
    && layer.opacity === CASSETTE_LAYER_DEFAULTS.opacity
    && layer.locked === CASSETTE_LAYER_DEFAULTS.locked
    && layer.styleId === CASSETTE_LAYER_DEFAULTS.styleId
    && layer.title === CASSETTE_LAYER_DEFAULTS.title
    && layer.author === CASSETTE_LAYER_DEFAULTS.author
    && layer.titleOffsetX === CASSETTE_LAYER_DEFAULTS.titleOffsetX
    && layer.titleOffsetY === CASSETTE_LAYER_DEFAULTS.titleOffsetY
    && layer.authorOffsetX === CASSETTE_LAYER_DEFAULTS.authorOffsetX
    && layer.authorOffsetY === CASSETTE_LAYER_DEFAULTS.authorOffsetY
    && layer.textColor === CASSETTE_LAYER_DEFAULTS.textColor
    && layer.audioReactive === CASSETTE_LAYER_DEFAULTS.audioReactive
    && layer.scale === CASSETTE_LAYER_DEFAULTS.scale
    && layer.offsetX === CASSETTE_LAYER_DEFAULTS.offsetX
    && layer.offsetY === CASSETTE_LAYER_DEFAULTS.offsetY
    && layer.rotation === CASSETTE_LAYER_DEFAULTS.rotation
  )
}

export function cassetteLayersMatch(a: CassetteLayer, b: CassetteLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.styleId === b.styleId
    && a.title === b.title
    && a.author === b.author
    && a.titleOffsetX === b.titleOffsetX
    && a.titleOffsetY === b.titleOffsetY
    && a.authorOffsetX === b.authorOffsetX
    && a.authorOffsetY === b.authorOffsetY
    && a.textColor === b.textColor
    && a.audioReactive === b.audioReactive
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
  )
}
