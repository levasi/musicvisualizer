import type { Object3DLayer, VisualizerLayer } from '~/types/layers'
import type { EngineSize } from '~/engine/types'

export function pixelView(size: EngineSize) {
  return { width: size.width, height: size.height }
}

export function asObject3DLayer(layer: VisualizerLayer): Object3DLayer | null {
  return layer.type === 'object3d' ? (layer as Object3DLayer) : null
}

export function isObject3DLike(layer: VisualizerLayer): boolean {
  return layer.type === 'object3d'
}
