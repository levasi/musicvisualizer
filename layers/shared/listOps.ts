import type { VisualizerLayer } from '~/types/layers'
import { clampLayerName } from '@/layers/shared/base'

export function moveLayerToIndex(
  layers: VisualizerLayer[],
  id: string,
  toIndex: number,
): VisualizerLayer[] {
  const fromIndex = layers.findIndex((l) => l.id === id)
  if (fromIndex < 0 || toIndex < 0 || toIndex >= layers.length || fromIndex === toIndex) {
    return layers
  }
  const next = [...layers]
  const [item] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, item!)
  return next
}

export function removeLayer(layers: VisualizerLayer[], id: string): VisualizerLayer[] {
  return layers.filter((l) => l.id !== id)
}

export function updateLayer(
  layers: VisualizerLayer[],
  id: string,
  patch: Partial<VisualizerLayer>,
): VisualizerLayer[] {
  return layers.map((l) => (l.id === id ? ({ ...l, ...patch } as VisualizerLayer) : l))
}

export function insertLayerAfter(
  layers: VisualizerLayer[],
  index: number,
  layer: VisualizerLayer,
): VisualizerLayer[] {
  const next = [...layers]
  const at = Math.max(0, Math.min(index + 1, next.length))
  next.splice(at, 0, layer)
  return next
}

/** Deep-clone a layer with a fresh id (and a “copy” name suffix). */
export function duplicateLayer(layer: VisualizerLayer): VisualizerLayer {
  const clone = structuredClone(layer) as VisualizerLayer
  clone.id = crypto.randomUUID()
  clone.name = clampLayerName(`${layer.name} copy`)
  return clone
}
