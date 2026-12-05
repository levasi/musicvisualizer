import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

/** Frequency ribbon draw mode (low → high Hz across width). */
export type WaveformStyle = 'line' | 'filled' | 'mirror' | 'bars' | 'dots' | 'ridge'

/** Fixed vertical extent for non-bars styles (fraction of canvas). */
export const WAVEFORM_RIBBON_HEIGHT = 0.28

/** Horizontal frequency ribbon — spectrum once from low to high Hz. */
export interface WaveformLayer extends BaseLayer {
  type: 'waveform'
  style: WaveformStyle
  /** Ribbon width as a fraction of the canvas (see {@link WAVEFORM_PARAM_RANGES}). */
  width: number
  /** Stroke / core color. */
  primaryColor: string
  /** Fill / mirror companion color. */
  secondaryColor: string
  /** Number of bars when style is {@link WaveformStyle bars}. */
  barCount: number
  /** Max bar height as a fraction of the canvas when style is bars. */
  barHeight: number
  /** Visual gain of the spectrum (see {@link WAVEFORM_PARAM_RANGES}). */
  amplitude: number
  /** How quickly the ribbon tracks live audio (see {@link WAVEFORM_PARAM_RANGES}). */
  speed: number
  /** Temporal smoothing of the ribbon (see {@link WAVEFORM_PARAM_RANGES}). */
  smoothing: number
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

/** Shared slider / clamp ranges for every waveform numeric param. Edit here only. */
export const WAVEFORM_PARAM_RANGES = {
  width: { min: 0.15, max: 1, step: 0.01 },
  barCount: { min: 8, max: 128, step: 1 },
  barHeight: { min: 0.05, max: 0.8, step: 0.01 },
  amplitude: { min: 0, max: 4, step: 0.05 },
  speed: { min: 0.01, max: 0.06, step: 0.01 },
  smoothing: { min: 0, max: 1, step: 0.01 },
  scale: { min: 0.25, max: 2, step: 0.05 },
  offsetX: { min: -1, max: 1, step: 0.01 },
  offsetY: { min: -1, max: 1, step: 0.01 },
  rotation: { min: -180, max: 180, step: 1 },
  opacity: { min: 0, max: 1, step: 0.01 },
} as const

export type WaveformParamRangeKey = keyof typeof WAVEFORM_PARAM_RANGES

export function clampWaveformParam(key: WaveformParamRangeKey, value: number): number {
  const { min, max } = WAVEFORM_PARAM_RANGES[key]
  if (key === 'barCount') {
    return Math.round(Math.min(max, Math.max(min, value)))
  }
  return Math.min(max, Math.max(min, value))
}

export const WAVEFORM_STYLE_LABELS: Record<WaveformStyle, string> = {
  line: 'Line',
  filled: 'Filled',
  mirror: 'Mirror',
  bars: 'Bars',
  dots: 'Dots',
  ridge: 'Ridge',
}

export function normalizeWaveformStyle(style: unknown): WaveformStyle {
  if (
    style === 'filled'
    || style === 'mirror'
    || style === 'bars'
    || style === 'dots'
    || style === 'ridge'
  ) {
    return style
  }
  return 'line'
}

/**
 * Defaults for newly inserted waveform layers.
 * Single source of truth — create / reset / settings ranges all read from here.
 * Values must stay within {@link WAVEFORM_PARAM_RANGES}.
 */
export const WAVEFORM_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Waveform',
  visible: true,
  opacity: 0.95,
  style: 'filled' as WaveformStyle,
  width: 0.88,
  primaryColor: '#f2f6ff',
  secondaryColor: '#5b9dff',
  barCount: 48,
  barHeight: 0.28,
  amplitude: 1.15,
  /** Was 0.22 (above range max); clamped create always produced 0.06. */
  speed: 0.06,
  smoothing: 0.32,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

export const WAVEFORM_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'opacity',
]

export const WAVEFORM_LAYER_LABEL = 'Waveform'

export function createWaveformLayer(partial?: Partial<WaveformLayer> & { height?: number }): WaveformLayer {
  const legacyHeight = typeof partial?.height === 'number' ? partial.height : undefined
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? WAVEFORM_LAYER_DEFAULTS.name),
    type: 'waveform',
    visible: partial?.visible ?? WAVEFORM_LAYER_DEFAULTS.visible,
    opacity: clampWaveformParam('opacity', partial?.opacity ?? WAVEFORM_LAYER_DEFAULTS.opacity),
    locked: partial?.locked ?? WAVEFORM_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    style: normalizeWaveformStyle(partial?.style ?? WAVEFORM_LAYER_DEFAULTS.style),
    width: clampWaveformParam('width', partial?.width ?? WAVEFORM_LAYER_DEFAULTS.width),
    primaryColor: partial?.primaryColor ?? WAVEFORM_LAYER_DEFAULTS.primaryColor,
    secondaryColor: partial?.secondaryColor ?? WAVEFORM_LAYER_DEFAULTS.secondaryColor,
    barCount: clampWaveformParam(
      'barCount',
      partial?.barCount ?? WAVEFORM_LAYER_DEFAULTS.barCount,
    ),
    barHeight: clampWaveformParam(
      'barHeight',
      partial?.barHeight ?? legacyHeight ?? WAVEFORM_LAYER_DEFAULTS.barHeight,
    ),
    amplitude: clampWaveformParam('amplitude', partial?.amplitude ?? WAVEFORM_LAYER_DEFAULTS.amplitude),
    speed: clampWaveformParam('speed', partial?.speed ?? WAVEFORM_LAYER_DEFAULTS.speed),
    smoothing: clampWaveformParam('smoothing', partial?.smoothing ?? WAVEFORM_LAYER_DEFAULTS.smoothing),
    offsetX: clampWaveformParam('offsetX', partial?.offsetX ?? WAVEFORM_LAYER_DEFAULTS.offsetX),
    offsetY: clampWaveformParam('offsetY', partial?.offsetY ?? WAVEFORM_LAYER_DEFAULTS.offsetY),
    scale: clampWaveformParam('scale', partial?.scale ?? WAVEFORM_LAYER_DEFAULTS.scale),
    rotation: clampWaveformParam('rotation', partial?.rotation ?? WAVEFORM_LAYER_DEFAULTS.rotation),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

/** Content that survives a factory reset (identity only for waveform). */
export function resetWaveformToFactory(layer: WaveformLayer): WaveformLayer {
  return createWaveformLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isWaveformAtFactoryDefaults(layer: WaveformLayer): boolean {
  return (
    layer.visible === WAVEFORM_LAYER_DEFAULTS.visible
    && layer.opacity === WAVEFORM_LAYER_DEFAULTS.opacity
    && layer.locked === WAVEFORM_LAYER_DEFAULTS.locked
    && layer.style === WAVEFORM_LAYER_DEFAULTS.style
    && layer.width === WAVEFORM_LAYER_DEFAULTS.width
    && layer.primaryColor === WAVEFORM_LAYER_DEFAULTS.primaryColor
    && layer.secondaryColor === WAVEFORM_LAYER_DEFAULTS.secondaryColor
    && layer.barCount === WAVEFORM_LAYER_DEFAULTS.barCount
    && layer.barHeight === WAVEFORM_LAYER_DEFAULTS.barHeight
    && layer.amplitude === WAVEFORM_LAYER_DEFAULTS.amplitude
    && layer.speed === WAVEFORM_LAYER_DEFAULTS.speed
    && layer.smoothing === WAVEFORM_LAYER_DEFAULTS.smoothing
    && layer.scale === WAVEFORM_LAYER_DEFAULTS.scale
    && layer.offsetX === WAVEFORM_LAYER_DEFAULTS.offsetX
    && layer.offsetY === WAVEFORM_LAYER_DEFAULTS.offsetY
    && layer.rotation === WAVEFORM_LAYER_DEFAULTS.rotation
  )
}

export function waveformLayersMatch(a: WaveformLayer, b: WaveformLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.style === b.style
    && a.width === b.width
    && a.primaryColor === b.primaryColor
    && a.secondaryColor === b.secondaryColor
    && a.barCount === b.barCount
    && a.barHeight === b.barHeight
    && a.amplitude === b.amplitude
    && a.speed === b.speed
    && a.smoothing === b.smoothing
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
  )
}
