import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  TIMER_LAYER_ANIMATION_DEFAULTS,
  clampLayerName,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'
import type { StyledTextLayerFields, TextAlign, TextFontStyle, TextTransform } from '@/layers/shared/textFields'

export interface TimerLayer extends BaseLayer, StyledTextLayerFields {
  type: 'timer'
  placeholder: string
}

export const TIMER_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Timer',
  visible: true,
  opacity: 1,
  placeholder: '0:00',
  color: '#ffffff',
  fontSize: 40,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontWeight: '500',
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

export const TIMER_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'fontSize',
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'opacity',
]

export const TIMER_LAYER_LABEL = 'Timer'

export function createTimerLayer(partial?: Partial<TimerLayer>): TimerLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? TIMER_LAYER_DEFAULTS.name),
    type: 'timer',
    visible: partial?.visible ?? TIMER_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? TIMER_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? TIMER_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    placeholder: partial?.placeholder ?? TIMER_LAYER_DEFAULTS.placeholder,
    color: partial?.color ?? TIMER_LAYER_DEFAULTS.color,
    fontSize: partial?.fontSize ?? TIMER_LAYER_DEFAULTS.fontSize,
    fontFamily: partial?.fontFamily ?? TIMER_LAYER_DEFAULTS.fontFamily,
    fontWeight: partial?.fontWeight ?? TIMER_LAYER_DEFAULTS.fontWeight,
    fontStyle: partial?.fontStyle ?? TIMER_LAYER_DEFAULTS.fontStyle,
    letterSpacing: partial?.letterSpacing ?? TIMER_LAYER_DEFAULTS.letterSpacing,
    lineHeight: partial?.lineHeight ?? TIMER_LAYER_DEFAULTS.lineHeight,
    textTransform: partial?.textTransform ?? TIMER_LAYER_DEFAULTS.textTransform,
    textAlign: partial?.textAlign ?? TIMER_LAYER_DEFAULTS.textAlign,
    strokeWidth: partial?.strokeWidth ?? TIMER_LAYER_DEFAULTS.strokeWidth,
    strokeColor: partial?.strokeColor ?? TIMER_LAYER_DEFAULTS.strokeColor,
    shadowEnabled: partial?.shadowEnabled ?? TIMER_LAYER_DEFAULTS.shadowEnabled,
    shadowBlur: partial?.shadowBlur ?? TIMER_LAYER_DEFAULTS.shadowBlur,
    shadowColor: partial?.shadowColor ?? TIMER_LAYER_DEFAULTS.shadowColor,
    shadowOffsetX: partial?.shadowOffsetX ?? TIMER_LAYER_DEFAULTS.shadowOffsetX,
    shadowOffsetY: partial?.shadowOffsetY ?? TIMER_LAYER_DEFAULTS.shadowOffsetY,
    scale: partial?.scale ?? TIMER_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? TIMER_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? TIMER_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? TIMER_LAYER_DEFAULTS.rotation,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [...TIMER_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...TIMER_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...TIMER_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...TIMER_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  }
}

export function resetTimerToFactory(layer: TimerLayer): TimerLayer {
  return createTimerLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: {
      scale: [...TIMER_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...TIMER_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...TIMER_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...TIMER_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  })
}

export function timerLayerStyleKey(layer: TimerLayer): string {
  return [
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
    layer.placeholder,
  ].join('|')
}

export function timerLayerContentKey(layer: TimerLayer, trackSeconds: number): string {
  return `${timerLayerStyleKey(layer)}|${Math.max(0, Math.floor(trackSeconds))}`
}

export function isTimerAtFactoryDefaults(layer: TimerLayer): boolean {
  return (
    layer.visible === TIMER_LAYER_DEFAULTS.visible
    && layer.opacity === TIMER_LAYER_DEFAULTS.opacity
    && layer.locked === TIMER_LAYER_DEFAULTS.locked
    && layer.placeholder === TIMER_LAYER_DEFAULTS.placeholder
    && layer.color === TIMER_LAYER_DEFAULTS.color
    && layer.fontSize === TIMER_LAYER_DEFAULTS.fontSize
    && layer.fontFamily === TIMER_LAYER_DEFAULTS.fontFamily
    && layer.fontWeight === TIMER_LAYER_DEFAULTS.fontWeight
    && layer.fontStyle === TIMER_LAYER_DEFAULTS.fontStyle
    && layer.letterSpacing === TIMER_LAYER_DEFAULTS.letterSpacing
    && layer.lineHeight === TIMER_LAYER_DEFAULTS.lineHeight
    && layer.textTransform === TIMER_LAYER_DEFAULTS.textTransform
    && layer.textAlign === TIMER_LAYER_DEFAULTS.textAlign
    && layer.strokeWidth === TIMER_LAYER_DEFAULTS.strokeWidth
    && layer.strokeColor === TIMER_LAYER_DEFAULTS.strokeColor
    && layer.shadowEnabled === TIMER_LAYER_DEFAULTS.shadowEnabled
    && layer.shadowBlur === TIMER_LAYER_DEFAULTS.shadowBlur
    && layer.shadowColor === TIMER_LAYER_DEFAULTS.shadowColor
    && layer.shadowOffsetX === TIMER_LAYER_DEFAULTS.shadowOffsetX
    && layer.shadowOffsetY === TIMER_LAYER_DEFAULTS.shadowOffsetY
    && layer.scale === TIMER_LAYER_DEFAULTS.scale
    && layer.offsetX === TIMER_LAYER_DEFAULTS.offsetX
    && layer.offsetY === TIMER_LAYER_DEFAULTS.offsetY
    && layer.rotation === TIMER_LAYER_DEFAULTS.rotation
  )
}

export function timerLayersMatch(a: TimerLayer, b: TimerLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.placeholder === b.placeholder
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