import type { CircularSpectrumStyle } from '~/types/visualizer'
import type { LayerParamKey } from '~/types/layerParamModulation'
import { clampSpectrumBandPass } from '~/features/audio/frequencySpectrum'
import {
  BASE_LAYER_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

/** Radial FFT bars — White Snow–style neumorphic circular spectrum as a compositor layer. */
export interface CircularBarsLayer extends BaseLayer {
  type: 'circularBars'
  innerRadius: number
  maxBarLength: number
  barCount: number
  ringCount: number
  barWidth: number
  /** Whole ring rotation speed in degrees per second. */
  rotationSpeed: number
  style: CircularSpectrumStyle
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
  /** High-pass cutoff (Hz) — bars only react to frequencies above this. */
  highPassHz: number
  /** Low-pass cutoff (Hz) — bars only react to frequencies below this. */
  lowPassHz: number
  /** Inner / start of bar color gradient (glow) or bar tint (neumorphic). */
  primaryColor: string
  /** Outer / end of bar color gradient (glow). */
  secondaryColor: string
}

/** Circular bars layers only support bar styles — not procedural concentric rings. */
export function normalizeCircularBarsStyle(
  style?: CircularSpectrumStyle,
): Exclude<CircularSpectrumStyle, 'concentric'> {
  return style === 'neumorphic' ? 'neumorphic' : 'glow'
}

/**
 * Defaults for newly inserted circular bars layers.
 * Single source of truth for create / reset / settings.
 */
export const CIRCULAR_BARS_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Bars',
  visible: true,
  opacity: 0.92,
  innerRadius: 0.36,
  maxBarLength: 0.11,
  barCount: 80,
  ringCount: 1,
  barWidth: 2.8,
  rotationSpeed: 4,
  style: 'glow' as CircularSpectrumStyle,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
  highPassHz: 20,
  lowPassHz: 16_000,
  primaryColor: '#ff2d95',
  secondaryColor: '#4d9fff',
} as const

export const CIRCULAR_BARS_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'opacity',
]

export const CIRCULAR_BARS_LAYER_LABEL = 'Circular bars'

export function createCircularBarsLayer(partial?: Partial<CircularBarsLayer>): CircularBarsLayer {
  const bandPass = clampSpectrumBandPass(
    partial?.highPassHz ?? CIRCULAR_BARS_LAYER_DEFAULTS.highPassHz,
    partial?.lowPassHz ?? CIRCULAR_BARS_LAYER_DEFAULTS.lowPassHz,
  )

  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? CIRCULAR_BARS_LAYER_DEFAULTS.name),
    type: 'circularBars',
    visible: partial?.visible ?? CIRCULAR_BARS_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? CIRCULAR_BARS_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? CIRCULAR_BARS_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    innerRadius: partial?.innerRadius ?? CIRCULAR_BARS_LAYER_DEFAULTS.innerRadius,
    maxBarLength: partial?.maxBarLength ?? CIRCULAR_BARS_LAYER_DEFAULTS.maxBarLength,
    barCount: partial?.barCount ?? CIRCULAR_BARS_LAYER_DEFAULTS.barCount,
    ringCount: partial?.ringCount ?? CIRCULAR_BARS_LAYER_DEFAULTS.ringCount,
    barWidth: partial?.barWidth ?? CIRCULAR_BARS_LAYER_DEFAULTS.barWidth,
    rotationSpeed: partial?.rotationSpeed ?? CIRCULAR_BARS_LAYER_DEFAULTS.rotationSpeed,
    style: normalizeCircularBarsStyle(partial?.style ?? CIRCULAR_BARS_LAYER_DEFAULTS.style),
    offsetX: partial?.offsetX ?? CIRCULAR_BARS_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? CIRCULAR_BARS_LAYER_DEFAULTS.offsetY,
    scale: partial?.scale ?? CIRCULAR_BARS_LAYER_DEFAULTS.scale,
    rotation: partial?.rotation ?? CIRCULAR_BARS_LAYER_DEFAULTS.rotation,
    highPassHz: bandPass.highPassHz,
    lowPassHz: bandPass.lowPassHz,
    primaryColor: partial?.primaryColor ?? CIRCULAR_BARS_LAYER_DEFAULTS.primaryColor,
    secondaryColor: partial?.secondaryColor ?? CIRCULAR_BARS_LAYER_DEFAULTS.secondaryColor,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetCircularBarsToFactory(layer: CircularBarsLayer): CircularBarsLayer {
  return createCircularBarsLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isCircularBarsAtFactoryDefaults(layer: CircularBarsLayer): boolean {
  return (
    layer.visible === CIRCULAR_BARS_LAYER_DEFAULTS.visible
    && layer.opacity === CIRCULAR_BARS_LAYER_DEFAULTS.opacity
    && layer.locked === CIRCULAR_BARS_LAYER_DEFAULTS.locked
    && layer.innerRadius === CIRCULAR_BARS_LAYER_DEFAULTS.innerRadius
    && layer.maxBarLength === CIRCULAR_BARS_LAYER_DEFAULTS.maxBarLength
    && layer.barCount === CIRCULAR_BARS_LAYER_DEFAULTS.barCount
    && layer.ringCount === CIRCULAR_BARS_LAYER_DEFAULTS.ringCount
    && layer.barWidth === CIRCULAR_BARS_LAYER_DEFAULTS.barWidth
    && layer.rotationSpeed === CIRCULAR_BARS_LAYER_DEFAULTS.rotationSpeed
    && layer.style === CIRCULAR_BARS_LAYER_DEFAULTS.style
    && layer.scale === CIRCULAR_BARS_LAYER_DEFAULTS.scale
    && layer.offsetX === CIRCULAR_BARS_LAYER_DEFAULTS.offsetX
    && layer.offsetY === CIRCULAR_BARS_LAYER_DEFAULTS.offsetY
    && layer.rotation === CIRCULAR_BARS_LAYER_DEFAULTS.rotation
    && layer.highPassHz === CIRCULAR_BARS_LAYER_DEFAULTS.highPassHz
    && layer.lowPassHz === CIRCULAR_BARS_LAYER_DEFAULTS.lowPassHz
    && layer.primaryColor === CIRCULAR_BARS_LAYER_DEFAULTS.primaryColor
    && layer.secondaryColor === CIRCULAR_BARS_LAYER_DEFAULTS.secondaryColor
  )
}

export function circularBarsLayersMatch(a: CircularBarsLayer, b: CircularBarsLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.innerRadius === b.innerRadius
    && a.maxBarLength === b.maxBarLength
    && a.barCount === b.barCount
    && a.ringCount === b.ringCount
    && a.barWidth === b.barWidth
    && a.rotationSpeed === b.rotationSpeed
    && a.style === b.style
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && a.highPassHz === b.highPassHz
    && a.lowPassHz === b.lowPassHz
    && a.primaryColor === b.primaryColor
    && a.secondaryColor === b.secondaryColor
  )
}
