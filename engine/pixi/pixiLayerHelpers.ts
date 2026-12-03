import type { Object3DLayer, Text3DLayer, VisualizerLayer } from '~/types/layers'
import { migrateText3DLayerToObject3D } from '~/utils/object3dResolve'
import type { EngineSize } from '~/engine/types'

export function pixelView(size: EngineSize) {
  return { width: size.width, height: size.height }
}

export function asObject3DLayer(layer: VisualizerLayer): Object3DLayer | null {
  if (layer.type === 'object3d') return layer as Object3DLayer
  if (layer.type === 'text3d') return migrateText3DLayerToObject3D(layer as Text3DLayer)
  return null
}

export function isObject3DLike(layer: VisualizerLayer): boolean {
  return layer.type === 'object3d' || layer.type === 'text3d'
}
