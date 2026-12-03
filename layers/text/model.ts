import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  TEXT_LAYER_ANIMATION_DEFAULTS,
  clampLayerName,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'
import type { StyledTextLayerFields, TextAlign, TextFontStyle, TextTransform } from '@/layers/shared/textFields'

export type {
  StyledTextLayerFields,
  TextAlign,
  TextFontStyle,
  TextTransform,
} from '@/layers/shared/textFields'

export interface TextLayer extends BaseLayer, StyledTextLayerFields {
  type: 'text'
  text: string
}

export const TEXT_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Text',
  visible: true,
  opacity: 1,
  text: 'Your text',
  color: '#ffffff',
  fontSize: 40,
  fontFamily: 'Inter, system-ui, sans-serif',
  fontWeight: '600',
  fontStyle: 'normal' as TextFontStyle,
  letterSpacing: 0,
  lineHeight: 1.3,
  textTransform: 'none' as TextTransform,
  textAlign: 'center' as TextAlign,
  strokeWidth: 0,
  strokeColor: '#000000',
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

export const TEXT_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'fontSize',
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'opacity',
]

export const TEXT_LAYER_LABEL = 'Text'

export function createTextLayer(partial?: Partial<TextLayer>): TextLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? TEXT_LAYER_DEFAULTS.name),
    type: 'text',
    visible: partial?.visible ?? TEXT_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? TEXT_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? TEXT_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    text: partial?.text ?? TEXT_LAYER_DEFAULTS.text,
    color: partial?.color ?? TEXT_LAYER_DEFAULTS.color,
    fontSize: partial?.fontSize ?? TEXT_LAYER_DEFAULTS.fontSize,
    fontFamily: partial?.fontFamily ?? TEXT_LAYER_DEFAULTS.fontFamily,
    fontWeight: partial?.fontWeight ?? TEXT_LAYER_DEFAULTS.fontWeight,
    fontStyle: partial?.fontStyle ?? TEXT_LAYER_DEFAULTS.fontStyle,
    letterSpacing: partial?.letterSpacing ?? TEXT_LAYER_DEFAULTS.letterSpacing,
    lineHeight: partial?.lineHeight ?? TEXT_LAYER_DEFAULTS.lineHeight,
    textTransform: partial?.textTransform ?? TEXT_LAYER_DEFAULTS.textTransform,
    textAlign: partial?.textAlign ?? TEXT_LAYER_DEFAULTS.textAlign,
    strokeWidth: partial?.strokeWidth ?? TEXT_LAYER_DEFAULTS.strokeWidth,
    strokeColor: partial?.strokeColor ?? TEXT_LAYER_DEFAULTS.strokeColor,
    shadowEnabled: partial?.shadowEnabled ?? TEXT_LAYER_DEFAULTS.shadowEnabled,
    shadowBlur: partial?.shadowBlur ?? TEXT_LAYER_DEFAULTS.shadowBlur,
    shadowColor: partial?.shadowColor ?? TEXT_LAYER_DEFAULTS.shadowColor,
    shadowOffsetX: partial?.shadowOffsetX ?? TEXT_LAYER_DEFAULTS.shadowOffsetX,
    shadowOffsetY: partial?.shadowOffsetY ?? TEXT_LAYER_DEFAULTS.shadowOffsetY,
    scale: partial?.scale ?? TEXT_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? TEXT_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? TEXT_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? TEXT_LAYER_DEFAULTS.rotation,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [...TEXT_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...TEXT_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...TEXT_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...TEXT_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  }
}

export function resetTextToFactory(layer: TextLayer): TextLayer {
  return createTextLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: {
      scale: [...TEXT_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...TEXT_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...TEXT_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...TEXT_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  })
}

export function textLayerContentKey(layer: TextLayer): string {
  return [
    layer.text,
    layer.color,
    layer.fontFamily,
    layer.fontWeight,
    layer.fontStyle,
    layer.letterSpacing,
    layer.lineHeight,
    layer.textTransform,
    layer.textAlign,
    layer.strokeWidth,
    layer.strokeColor,
    layer.shadowEnabled,
    layer.shadowBlur,
    layer.shadowColor,
    layer.shadowOffsetX,
    layer.shadowOffsetY,
  ].join('|')
}

export function isTextAtFactoryDefaults(layer: TextLayer): boolean {
  return (
    layer.visible === TEXT_LAYER_DEFAULTS.visible
    && layer.opacity === TEXT_LAYER_DEFAULTS.opacity
    && layer.locked === TEXT_LAYER_DEFAULTS.locked
    && layer.text === TEXT_LAYER_DEFAULTS.text
    && layer.color === TEXT_LAYER_DEFAULTS.color
    && layer.fontSize === TEXT_LAYER_DEFAULTS.fontSize
    && layer.fontFamily === TEXT_LAYER_DEFAULTS.fontFamily
    && layer.fontWeight === TEXT_LAYER_DEFAULTS.fontWeight
    && layer.fontStyle === TEXT_LAYER_DEFAULTS.fontStyle
    && layer.letterSpacing === TEXT_LAYER_DEFAULTS.letterSpacing
    && layer.lineHeight === TEXT_LAYER_DEFAULTS.lineHeight
    && layer.textTransform === TEXT_LAYER_DEFAULTS.textTransform
    && layer.textAlign === TEXT_LAYER_DEFAULTS.textAlign
    && layer.strokeWidth === TEXT_LAYER_DEFAULTS.strokeWidth
    && layer.strokeColor === TEXT_LAYER_DEFAULTS.strokeColor
    && layer.shadowEnabled === TEXT_LAYER_DEFAULTS.shadowEnabled
    && layer.shadowBlur === TEXT_LAYER_DEFAULTS.shadowBlur
    && layer.shadowColor === TEXT_LAYER_DEFAULTS.shadowColor
    && layer.shadowOffsetX === TEXT_LAYER_DEFAULTS.shadowOffsetX
    && layer.shadowOffsetY === TEXT_LAYER_DEFAULTS.shadowOffsetY
    && layer.scale === TEXT_LAYER_DEFAULTS.scale
    && layer.offsetX === TEXT_LAYER_DEFAULTS.offsetX
    && layer.offsetY === TEXT_LAYER_DEFAULTS.offsetY
    && layer.rotation === TEXT_LAYER_DEFAULTS.rotation
  )
}

export function textLayersMatch(a: TextLayer, b: TextLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.text === b.text
    && a.color === b.color
    && a.fontSize === b.fontSize
    && a.fontFamily === b.fontFamily
    && a.fontWeight === b.fontWeight
    && a.fontStyle === b.fontStyle
    && a.letterSpacing === b.letterSpacing
    && a.lineHeight === b.lineHeight
    && a.textTransform === b.textTransform
    && a.textAlign === b.textAlign
    && a.strokeWidth === b.strokeWidth
    && a.strokeColor === b.strokeColor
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