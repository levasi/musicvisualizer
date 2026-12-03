import type { LayerParamKey } from '~/types/layerParamModulation'
import { TEXT3D_LAYER_PARAM_KEYS } from '@/layers/text3d/model'
import {
  BASE_LAYER_DEFAULTS,
  EMPTY_LAYER_AUDIO_ANIMATION,
  clampLayerName,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

export interface Object3DLayer extends BaseLayer {
  type: 'object3d'
  templateId: string
  optionValues: Record<string, number | string | boolean>
  text?: string
  offsetX: number
  offsetY: number
  scale: number
  rotationX: number
  rotationY: number
  rotationZ: number
}

export const OBJECT3D_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: '3D',
  visible: true,
  opacity: 1,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotationX: 0,
  rotationY: 25,
  rotationZ: 0,
} as const

export const OBJECT3D_LAYER_PARAM_KEYS: LayerParamKey[] = TEXT3D_LAYER_PARAM_KEYS

export const OBJECT3D_LAYER_LABEL = '3D'

export function createObject3DLayer(
  partial: Partial<Object3DLayer> & { templateId: string },
): Object3DLayer {
  return {
    id: partial.id ?? crypto.randomUUID(),
    name: clampLayerName(partial.name ?? OBJECT3D_LAYER_DEFAULTS.name),
    type: 'object3d',
    visible: partial.visible ?? OBJECT3D_LAYER_DEFAULTS.visible,
    opacity: partial.opacity ?? OBJECT3D_LAYER_DEFAULTS.opacity,
    locked: partial.locked ?? OBJECT3D_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    templateId: partial.templateId,
    optionValues: partial.optionValues ?? {},
    text: partial.text,
    offsetX: partial.offsetX ?? OBJECT3D_LAYER_DEFAULTS.offsetX,
    offsetY: partial.offsetY ?? OBJECT3D_LAYER_DEFAULTS.offsetY,
    scale: partial.scale ?? OBJECT3D_LAYER_DEFAULTS.scale,
    rotationX: partial.rotationX ?? OBJECT3D_LAYER_DEFAULTS.rotationX,
    rotationY: partial.rotationY ?? OBJECT3D_LAYER_DEFAULTS.rotationY,
    rotationZ: partial.rotationZ ?? OBJECT3D_LAYER_DEFAULTS.rotationZ,
    paramModulations: partial.paramModulations,
    audioAnimation: partial.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetObject3DToFactory(layer: Object3DLayer): Object3DLayer {
  return createObject3DLayer({
    id: layer.id,
    name: layer.name,
    templateId: layer.templateId,
    optionValues: layer.optionValues,
    text: layer.text,
    paramModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isObject3DAtFactoryDefaults(layer: Object3DLayer): boolean {
  return (
    layer.visible === OBJECT3D_LAYER_DEFAULTS.visible
    && layer.opacity === OBJECT3D_LAYER_DEFAULTS.opacity
    && layer.locked === OBJECT3D_LAYER_DEFAULTS.locked
    && layer.offsetX === OBJECT3D_LAYER_DEFAULTS.offsetX
    && layer.offsetY === OBJECT3D_LAYER_DEFAULTS.offsetY
    && layer.scale === OBJECT3D_LAYER_DEFAULTS.scale
    && layer.rotationX === OBJECT3D_LAYER_DEFAULTS.rotationX
    && layer.rotationY === OBJECT3D_LAYER_DEFAULTS.rotationY
    && layer.rotationZ === OBJECT3D_LAYER_DEFAULTS.rotationZ
  )
}

export function object3dLayersMatch(a: Object3DLayer, b: Object3DLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.templateId === b.templateId
    && a.text === b.text
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.scale === b.scale
    && a.rotationX === b.rotationX
    && a.rotationY === b.rotationY
    && a.rotationZ === b.rotationZ
    && JSON.stringify(a.optionValues) === JSON.stringify(b.optionValues)
  )
}