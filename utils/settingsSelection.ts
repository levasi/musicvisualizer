import type { VisualizerSettings } from '@/types/visualizer'

/** Drop transient canvas selection so it doesn't affect dirty/undo comparisons. */
export function stripLayerSelection(settings: VisualizerSettings): VisualizerSettings {
  return {
    ...settings,
    selectedLayerId: null,
    selectedLayerIds: [],
  }
}

export function isLayerSelectionOnlyChange(
  before: VisualizerSettings,
  after: VisualizerSettings,
): boolean {
  return (
    JSON.stringify(stripLayerSelection(before)) === JSON.stringify(stripLayerSelection(after))
  )
}
