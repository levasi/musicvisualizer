import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  EMPTY_LAYER_AUDIO_ANIMATION,
  clampLayerName,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

export type Text3DShadingStyle = 'flat' | 'soft' | 'glossy'
export type Text3DFontWeight = 'regular' | 'bold'

/** @deprecated Prefer `Object3DLayer`. */
export interface Text3DLayer extends BaseLayer {
  type: 'text3d'
  text: string
  fontId: string
  fontWeight: Text3DFontWeight
  extrudeDepth: number
  bevelEnabled: boolean
  bevelSize: number
  bevelSegments: number
  curveSegments: number
  offsetX: number
  offsetY: number
  scale: number
  rotationX: number
  rotationY: number
  rotationZ: number
  color: string
  shadingStyle: Text3DShadingStyle
  emissiveColor: string
  emissiveIntensity: number
  perspectiveStrength: number
}

export const DEFAULT_TEXT3D_FONT_ID = 'helvetiker'

export const TEXT3D_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: '3D Text',
  visible: true,
  opacity: 1,
  text: 'Your text',
  fontId: DEFAULT_TEXT3D_FONT_ID,
  fontWeight: 'regular' as Text3DFontWeight,
  extrudeDepth: 25,
  bevelEnabled: true,
  bevelSize: 2.5,
  bevelSegments: 3,
  curveSegments: 8,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotationX: 0,
  rotationY: 25,
  rotationZ: 0,
  color: '#ffffff',
  shadingStyle: 'soft' as Text3DShadingStyle,
  emissiveColor: '#000000',
  emissiveIntensity: 0,
  perspectiveStrength: 0.35,
} as const

export const TEXT3D_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'rotationX',
  'rotationY',
  'extrudeDepth',
  'emissiveIntensity',
  'opacity',
]

export const TEXT3D_LAYER_LABEL = '3D Text'

export function createText3DLayer(partial?: Partial<Text3DLayer>): Text3DLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? TEXT3D_LAYER_DEFAULTS.name),
    type: 'text3d',
    visible: partial?.visible ?? TEXT3D_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? TEXT3D_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? TEXT3D_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    text: partial?.text ?? TEXT3D_LAYER_DEFAULTS.text,
    fontId: partial?.fontId ?? TEXT3D_LAYER_DEFAULTS.fontId,
    fontWeight: partial?.fontWeight ?? TEXT3D_LAYER_DEFAULTS.fontWeight,
    extrudeDepth: partial?.extrudeDepth ?? TEXT3D_LAYER_DEFAULTS.extrudeDepth,
    bevelEnabled: partial?.bevelEnabled ?? TEXT3D_LAYER_DEFAULTS.bevelEnabled,
    bevelSize: partial?.bevelSize ?? TEXT3D_LAYER_DEFAULTS.bevelSize,
    bevelSegments: partial?.bevelSegments ?? TEXT3D_LAYER_DEFAULTS.bevelSegments,
    curveSegments: partial?.curveSegments ?? TEXT3D_LAYER_DEFAULTS.curveSegments,
    offsetX: partial?.offsetX ?? TEXT3D_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? TEXT3D_LAYER_DEFAULTS.offsetY,
    scale: partial?.scale ?? TEXT3D_LAYER_DEFAULTS.scale,
    rotationX: partial?.rotationX ?? TEXT3D_LAYER_DEFAULTS.rotationX,
    rotationY: partial?.rotationY ?? TEXT3D_LAYER_DEFAULTS.rotationY,
    rotationZ: partial?.rotationZ ?? TEXT3D_LAYER_DEFAULTS.rotationZ,
    color: partial?.color ?? TEXT3D_LAYER_DEFAULTS.color,
    shadingStyle: partial?.shadingStyle ?? TEXT3D_LAYER_DEFAULTS.shadingStyle,
    emissiveColor: partial?.emissiveColor ?? TEXT3D_LAYER_DEFAULTS.emissiveColor,
    emissiveIntensity: partial?.emissiveIntensity ?? TEXT3D_LAYER_DEFAULTS.emissiveIntensity,
    perspectiveStrength: partial?.perspectiveStrength ?? TEXT3D_LAYER_DEFAULTS.perspectiveStrength,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetText3DToFactory(layer: Text3DLayer): Text3DLayer {
  return createText3DLayer({
    id: layer.id,
    name: layer.name,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function text3dLayerGeometryKey(layer: Text3DLayer): string {
  return [
    layer.text,
    layer.fontId,
    layer.fontWeight,
    layer.extrudeDepth,
    layer.bevelEnabled,
    layer.bevelSize,
    layer.bevelSegments,
    layer.curveSegments,
  ].join('|')
}

export function isText3DAtFactoryDefaults(layer: Text3DLayer): boolean {
  return (
    layer.visible === TEXT3D_LAYER_DEFAULTS.visible
    && layer.opacity === TEXT3D_LAYER_DEFAULTS.opacity
    && layer.locked === TEXT3D_LAYER_DEFAULTS.locked
    && layer.text === TEXT3D_LAYER_DEFAULTS.text
    && layer.fontId === TEXT3D_LAYER_DEFAULTS.fontId
    && layer.fontWeight === TEXT3D_LAYER_DEFAULTS.fontWeight
    && layer.extrudeDepth === TEXT3D_LAYER_DEFAULTS.extrudeDepth
    && layer.bevelEnabled === TEXT3D_LAYER_DEFAULTS.bevelEnabled
    && layer.bevelSize === TEXT3D_LAYER_DEFAULTS.bevelSize
    && layer.bevelSegments === TEXT3D_LAYER_DEFAULTS.bevelSegments
    && layer.curveSegments === TEXT3D_LAYER_DEFAULTS.curveSegments
    && layer.offsetX === TEXT3D_LAYER_DEFAULTS.offsetX
    && layer.offsetY === TEXT3D_LAYER_DEFAULTS.offsetY
    && layer.scale === TEXT3D_LAYER_DEFAULTS.scale
    && layer.rotationX === TEXT3D_LAYER_DEFAULTS.rotationX
    && layer.rotationY === TEXT3D_LAYER_DEFAULTS.rotationY
    && layer.rotationZ === TEXT3D_LAYER_DEFAULTS.rotationZ
    && layer.color === TEXT3D_LAYER_DEFAULTS.color
    && layer.shadingStyle === TEXT3D_LAYER_DEFAULTS.shadingStyle
    && layer.emissiveColor === TEXT3D_LAYER_DEFAULTS.emissiveColor
    && layer.emissiveIntensity === TEXT3D_LAYER_DEFAULTS.emissiveIntensity
    && layer.perspectiveStrength === TEXT3D_LAYER_DEFAULTS.perspectiveStrength
  )
}

export function text3dLayersMatch(a: Text3DLayer, b: Text3DLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.text === b.text
    && a.fontId === b.fontId
    && a.fontWeight === b.fontWeight
    && a.extrudeDepth === b.extrudeDepth
    && a.bevelEnabled === b.bevelEnabled
    && a.bevelSize === b.bevelSize
    && a.bevelSegments === b.bevelSegments
    && a.curveSegments === b.curveSegments
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.scale === b.scale
    && a.rotationX === b.rotationX
    && a.rotationY === b.rotationY
    && a.rotationZ === b.rotationZ
    && a.color === b.color
    && a.shadingStyle === b.shadingStyle
    && a.emissiveColor === b.emissiveColor
    && a.emissiveIntensity === b.emissiveIntensity
    && a.perspectiveStrength === b.perspectiveStrength
  )
}