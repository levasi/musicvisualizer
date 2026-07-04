import type { VisualizerLayer } from '~/types/layers'

export function sortLayers(layers: VisualizerLayer[]): VisualizerLayer[] {
  return [...layers]
}

export function moveLayer(
  layers: VisualizerLayer[],
  id: string,
  direction: 'up' | 'down',
): VisualizerLayer[] {
  const idx = layers.findIndex(l => l.id === id)
  if (idx < 0) return layers
  const swap = direction === 'up' ? idx - 1 : idx + 1
  if (swap < 0 || swap >= layers.length) return layers
  return moveLayerToIndex(layers, id, swap)
}

export function moveLayerToIndex(
  layers: VisualizerLayer[],
  id: string,
  toIndex: number,
): VisualizerLayer[] {
  const fromIndex = layers.findIndex(l => l.id === id)
  if (fromIndex < 0 || toIndex < 0 || toIndex >= layers.length || fromIndex === toIndex) {
    return layers
  }
  const next = [...layers]
  const [item] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, item!)
  return next
}

export function removeLayer(layers: VisualizerLayer[], id: string): VisualizerLayer[] {
  return layers.filter(l => l.id !== id)
}

export function updateLayer(
  layers: VisualizerLayer[],
  id: string,
  patch: Partial<VisualizerLayer>,
): VisualizerLayer[] {
  return layers.map(l => (l.id === id ? { ...l, ...patch } as VisualizerLayer : l))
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
