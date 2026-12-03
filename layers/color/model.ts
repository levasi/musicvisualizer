import type { LayerParamKey } from '~/types/layerParamModulation'
import { CIRCULAR_BARS_LAYER_PARAM_KEYS } from '@/layers/circularBars/model'
import {
  BASE_LAYER_DEFAULTS,
  EMPTY_LAYER_AUDIO_ANIMATION,
  clampLayerName,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

export type ColorFillType = 'solid' | 'linearGradient' | 'radialGradient'

export interface ColorLayer extends BaseLayer {
  type: 'color'
  fillType: ColorFillType
  solidColor: string
  gradientStartColor: string
  gradientEndColor: string
  gradientAngle: number
  width: number
  height: number
  borderWidth: number
  borderColor: string
  borderRadius: number
  blur: number
  shadowEnabled: boolean
  shadowBlur: number
  shadowColor: string
  shadowOffsetX: number
  shadowOffsetY: number
  scale: number
  offsetX: number
  offsetY: number
  rotation: number
}

export const COLOR_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Color',
  visible: true,
  opacity: 1,
  fillType: 'linearGradient' as ColorFillType,
  solidColor: '#6366f1',
  gradientStartColor: '#6366f1',
  gradientEndColor: '#ec4899',
  gradientAngle: 135,
  width: 1,
  height: 1,
  borderWidth: 0,
  borderColor: '#ffffff',
  borderRadius: 0,
  blur: 0,
  shadowEnabled: false,
  shadowBlur: 16,
  shadowColor: '#00000066',
  shadowOffsetX: 0,
  shadowOffsetY: 8,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
} as const

export const COLOR_LAYER_PARAM_KEYS: LayerParamKey[] = CIRCULAR_BARS_LAYER_PARAM_KEYS

export const COLOR_LAYER_LABEL = 'Color'

export function createColorLayer(partial?: Partial<ColorLayer>): ColorLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? COLOR_LAYER_DEFAULTS.name),
    type: 'color',
    visible: partial?.visible ?? COLOR_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? COLOR_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? COLOR_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    fillType: partial?.fillType ?? COLOR_LAYER_DEFAULTS.fillType,
    solidColor: partial?.solidColor ?? COLOR_LAYER_DEFAULTS.solidColor,
    gradientStartColor: partial?.gradientStartColor ?? COLOR_LAYER_DEFAULTS.gradientStartColor,
    gradientEndColor: partial?.gradientEndColor ?? COLOR_LAYER_DEFAULTS.gradientEndColor,
    gradientAngle: partial?.gradientAngle ?? COLOR_LAYER_DEFAULTS.gradientAngle,
    width: partial?.width ?? COLOR_LAYER_DEFAULTS.width,
    height: partial?.height ?? COLOR_LAYER_DEFAULTS.height,
    borderWidth: partial?.borderWidth ?? COLOR_LAYER_DEFAULTS.borderWidth,
    borderColor: partial?.borderColor ?? COLOR_LAYER_DEFAULTS.borderColor,
    borderRadius: partial?.borderRadius ?? COLOR_LAYER_DEFAULTS.borderRadius,
    blur: partial?.blur ?? COLOR_LAYER_DEFAULTS.blur,
    shadowEnabled: partial?.shadowEnabled ?? COLOR_LAYER_DEFAULTS.shadowEnabled,
    shadowBlur: partial?.shadowBlur ?? COLOR_LAYER_DEFAULTS.shadowBlur,
    shadowColor: partial?.shadowColor ?? COLOR_LAYER_DEFAULTS.shadowColor,
    shadowOffsetX: partial?.shadowOffsetX ?? COLOR_LAYER_DEFAULTS.shadowOffsetX,
    shadowOffsetY: partial?.shadowOffsetY ?? COLOR_LAYER_DEFAULTS.shadowOffsetY,
    scale: partial?.scale ?? COLOR_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? COLOR_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? COLOR_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? COLOR_LAYER_DEFAULTS.rotation,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetColorToFactory(layer: ColorLayer): ColorLayer {
  return createColorLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isColorAtFactoryDefaults(layer: ColorLayer): boolean {
  return (
    layer.visible === COLOR_LAYER_DEFAULTS.visible
    && layer.opacity === COLOR_LAYER_DEFAULTS.opacity
    && layer.locked === COLOR_LAYER_DEFAULTS.locked
    && layer.fillType === COLOR_LAYER_DEFAULTS.fillType
    && layer.solidColor === COLOR_LAYER_DEFAULTS.solidColor
    && layer.gradientStartColor === COLOR_LAYER_DEFAULTS.gradientStartColor
    && layer.gradientEndColor === COLOR_LAYER_DEFAULTS.gradientEndColor
    && layer.gradientAngle === COLOR_LAYER_DEFAULTS.gradientAngle
    && layer.width === COLOR_LAYER_DEFAULTS.width
    && layer.height === COLOR_LAYER_DEFAULTS.height
    && layer.borderWidth === COLOR_LAYER_DEFAULTS.borderWidth
    && layer.borderColor === COLOR_LAYER_DEFAULTS.borderColor
    && layer.borderRadius === COLOR_LAYER_DEFAULTS.borderRadius
    && layer.blur === COLOR_LAYER_DEFAULTS.blur
    && layer.shadowEnabled === COLOR_LAYER_DEFAULTS.shadowEnabled
    && layer.shadowBlur === COLOR_LAYER_DEFAULTS.shadowBlur
    && layer.shadowColor === COLOR_LAYER_DEFAULTS.shadowColor
    && layer.shadowOffsetX === COLOR_LAYER_DEFAULTS.shadowOffsetX
    && layer.shadowOffsetY === COLOR_LAYER_DEFAULTS.shadowOffsetY
    && layer.scale === COLOR_LAYER_DEFAULTS.scale
    && layer.offsetX === COLOR_LAYER_DEFAULTS.offsetX
    && layer.offsetY === COLOR_LAYER_DEFAULTS.offsetY
    && layer.rotation === COLOR_LAYER_DEFAULTS.rotation
  )
}

export function colorLayersMatch(a: ColorLayer, b: ColorLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.fillType === b.fillType
    && a.solidColor === b.solidColor
    && a.gradientStartColor === b.gradientStartColor
    && a.gradientEndColor === b.gradientEndColor
    && a.gradientAngle === b.gradientAngle
    && a.width === b.width
    && a.height === b.height
    && a.borderWidth === b.borderWidth
    && a.borderColor === b.borderColor
    && a.borderRadius === b.borderRadius
    && a.blur === b.blur
    && a.shadowEnabled === b.shadowEnabled
    && a.shadowBlur === b.shadowBlur
    && a.shadowColor === b.shadowColor
    && a.shadowOffsetX === b.shadowOffsetX
    && a.shadowOffsetY === b.shadowOffsetY
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
  )
}