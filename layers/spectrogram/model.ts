import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

/** 3D spectrogram terrain of the track, styled like the homepage hero. */
export interface SpectrogramLayer extends BaseLayer {
  type: 'spectrogram'
  /** Box width as a fraction of the canvas. */
  width: number
  /** Box height as a fraction of the canvas. */
  height: number
  /** Loudness multiplier applied after the floor (taller, brighter peaks). */
  gain: number
  /** Loudness below this (0–1) stays flat, hiding the noise floor. */
  floor: number
  /** Draw the dark panel behind the field (homepage look); off = transparent. */
  background: boolean
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Shared slider / clamp ranges for every spectrogram numeric param. Edit here only. */
export const SPECTROGRAM_PARAM_RANGES = {
  width: { min: 0.1, max: 1, step: 0.01 },
  height: { min: 0.1, max: 1, step: 0.01 },
  gain: { min: 0.25, max: 4, step: 0.05 },
  floor: { min: 0, max: 0.9, step: 0.01 },
  scale: { min: 0.25, max: 2, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
} as const

export type SpectrogramParamRangeKey = keyof typeof SPECTROGRAM_PARAM_RANGES

export function clampSpectrogramParam(key: SpectrogramParamRangeKey, value: number): number {
  const { min, max } = SPECTROGRAM_PARAM_RANGES[key]
  const n = Number.isFinite(value) ? value : min
  return Math.min(max, Math.max(min, n))
}

/**
 * Defaults for newly inserted spectrogram layers.
 * Values must stay within {@link SPECTROGRAM_PARAM_RANGES}.
 */
export const SPECTROGRAM_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Spectrogram',
  visible: true,
  opacity: 1,
  width: 1,
  height: 1,
  gain: 1.2,
  floor: 0.25,
  background: true,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

export const SPECTROGRAM_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'opacity',
]

export const SPECTROGRAM_LAYER_LABEL = 'Spectrogram'

export function createSpectrogramLayer(partial?: Partial<SpectrogramLayer>): SpectrogramLayer {
  const d = SPECTROGRAM_LAYER_DEFAULTS
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? d.name),
    type: 'spectrogram',
    visible: partial?.visible ?? d.visible,
    opacity: clampSpectrogramParam('opacity', partial?.opacity ?? d.opacity),
    locked: partial?.locked ?? d.locked,
    ...resolveLayerAxisScale(partial),
    width: clampSpectrogramParam('width', partial?.width ?? d.width),
    height: clampSpectrogramParam('height', partial?.height ?? d.height),
    gain: clampSpectrogramParam('gain', partial?.gain ?? d.gain),
    floor: clampSpectrogramParam('floor', partial?.floor ?? d.floor),
    background: typeof partial?.background === 'boolean' ? partial.background : d.background,
    offsetX: clampSpectrogramParam('offsetX', partial?.offsetX ?? d.offsetX),
    offsetY: clampSpectrogramParam('offsetY', partial?.offsetY ?? d.offsetY),
    scale: clampSpectrogramParam('scale', partial?.scale ?? d.scale),
    rotation: clampSpectrogramParam('rotation', partial?.rotation ?? d.rotation),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetSpectrogramToFactory(layer: SpectrogramLayer): SpectrogramLayer {
  return createSpectrogramLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

/** Every saved field that a factory reset or baseline comparison should look at. */
const COMPARED_FIELDS = [
  'visible',
  'opacity',
  'locked',
  'width',
  'height',
  'gain',
  'floor',
  'background',
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
] as const satisfies ReadonlyArray<keyof SpectrogramLayer & keyof typeof SPECTROGRAM_LAYER_DEFAULTS>

export function isSpectrogramAtFactoryDefaults(layer: SpectrogramLayer): boolean {
  return COMPARED_FIELDS.every((key) => layer[key] === SPECTROGRAM_LAYER_DEFAULTS[key])
}

export function spectrogramLayersMatch(a: SpectrogramLayer, b: SpectrogramLayer): boolean {
  return COMPARED_FIELDS.every((key) => a[key] === b[key])
}
