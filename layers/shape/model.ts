import type { LayerParamKey } from '~/types/layerParamModulation'
import { CIRCULAR_BARS_LAYER_PARAM_KEYS } from '@/layers/circularBars/model'
import {
  BASE_LAYER_DEFAULTS,
  EMPTY_LAYER_AUDIO_ANIMATION,
  clampLayerName,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

export type ShapeKind =
  | 'rectangle'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'star'
  | 'hexagon'
  | 'line'

export const SHAPE_KIND_LABELS: Record<ShapeKind, string> = {
  rectangle: 'Rectangle',
  circle: 'Circle',
  ellipse: 'Ellipse',
  triangle: 'Triangle',
  star: 'Star',
  hexagon: 'Hexagon',
  line: 'Line',
}

export interface ShapeLayer extends BaseLayer {
  type: 'shape'
  shape: ShapeKind
  fillColor: string
  strokeColor: string
  strokeWidth: number
  width: number
  height: number
  cornerRadius: number
  starPoints: number
  scale: number
  offsetX: number
  offsetY: number
  rotation: number
}

export const SHAPE_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Shape',
  visible: true,
  opacity: 1,
  shape: 'rectangle' as ShapeKind,
  fillColor: '#8dba13',
  strokeColor: '#ffffff',
  strokeWidth: 0,
  width: 0.35,
  height: 0.35,
  cornerRadius: 16,
  starPoints: 5,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
} as const

export const SHAPE_LAYER_PARAM_KEYS: LayerParamKey[] = CIRCULAR_BARS_LAYER_PARAM_KEYS

export const SHAPE_LAYER_LABEL = 'Shape'

export function createShapeLayer(partial?: Partial<ShapeLayer>): ShapeLayer {
  const shape = partial?.shape ?? SHAPE_LAYER_DEFAULTS.shape
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? SHAPE_LAYER_DEFAULTS.name),
    type: 'shape',
    visible: partial?.visible ?? SHAPE_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? SHAPE_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? SHAPE_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    shape,
    fillColor: partial?.fillColor ?? SHAPE_LAYER_DEFAULTS.fillColor,
    strokeColor: partial?.strokeColor ?? SHAPE_LAYER_DEFAULTS.strokeColor,
    strokeWidth: partial?.strokeWidth ?? SHAPE_LAYER_DEFAULTS.strokeWidth,
    width: partial?.width ?? SHAPE_LAYER_DEFAULTS.width,
    height: partial?.height ?? SHAPE_LAYER_DEFAULTS.height,
    cornerRadius: partial?.cornerRadius ?? SHAPE_LAYER_DEFAULTS.cornerRadius,
    starPoints: Math.max(3, Math.min(12, Math.round(partial?.starPoints ?? SHAPE_LAYER_DEFAULTS.starPoints))),
    scale: partial?.scale ?? SHAPE_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? SHAPE_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? SHAPE_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? SHAPE_LAYER_DEFAULTS.rotation,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetShapeToFactory(layer: ShapeLayer): ShapeLayer {
  return createShapeLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isShapeAtFactoryDefaults(layer: ShapeLayer): boolean {
  return (
    layer.visible === SHAPE_LAYER_DEFAULTS.visible
    && layer.opacity === SHAPE_LAYER_DEFAULTS.opacity
    && layer.locked === SHAPE_LAYER_DEFAULTS.locked
    && layer.shape === SHAPE_LAYER_DEFAULTS.shape
    && layer.fillColor === SHAPE_LAYER_DEFAULTS.fillColor
    && layer.strokeColor === SHAPE_LAYER_DEFAULTS.strokeColor
    && layer.strokeWidth === SHAPE_LAYER_DEFAULTS.strokeWidth
    && layer.width === SHAPE_LAYER_DEFAULTS.width
    && layer.height === SHAPE_LAYER_DEFAULTS.height
    && layer.cornerRadius === SHAPE_LAYER_DEFAULTS.cornerRadius
    && layer.starPoints === SHAPE_LAYER_DEFAULTS.starPoints
    && layer.scale === SHAPE_LAYER_DEFAULTS.scale
    && layer.offsetX === SHAPE_LAYER_DEFAULTS.offsetX
    && layer.offsetY === SHAPE_LAYER_DEFAULTS.offsetY
    && layer.rotation === SHAPE_LAYER_DEFAULTS.rotation
  )
}

export function shapeLayersMatch(a: ShapeLayer, b: ShapeLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.shape === b.shape
    && a.fillColor === b.fillColor
    && a.strokeColor === b.strokeColor
    && a.strokeWidth === b.strokeWidth
    && a.width === b.width
    && a.height === b.height
    && a.cornerRadius === b.cornerRadius
    && a.starPoints === b.starPoints
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
  )
}