import type { VisualizerSettings } from '~/types/visualizer'

/** Resolve the active multi-selection, falling back to legacy single `selectedLayerId`. */
export function resolveSelectedLayerIds(settings: Pick<VisualizerSettings, 'selectedLayerId' | 'selectedLayerIds'>): string[] {
  const layers = settings.selectedLayerIds
  if (Array.isArray(layers) && layers.length > 0) {
    return layers.filter((id, index, list) => id && list.indexOf(id) === index)
  }
  return settings.selectedLayerId ? [settings.selectedLayerId] : []
}

export function primarySelectedLayerId(ids: string[]): string | null {
  return ids.length > 0 ? ids[ids.length - 1]! : null
}

/** Replace selection with a single layer (or clear). */
export function selectOnlyLayer(layerId: string | null): Pick<VisualizerSettings, 'selectedLayerId' | 'selectedLayerIds'> {
  if (!layerId) {
    return { selectedLayerId: null, selectedLayerIds: [] }
  }
  return { selectedLayerId: layerId, selectedLayerIds: [layerId] }
}

/** Shift-click: toggle `layerId` in/out of the current selection. */
export function toggleLayerInSelection(
  settings: Pick<VisualizerSettings, 'selectedLayerId' | 'selectedLayerIds'>,
  layerId: string,
): Pick<VisualizerSettings, 'selectedLayerId' | 'selectedLayerIds'> {
  const current = resolveSelectedLayerIds(settings)
  const exists = current.includes(layerId)
  const selectedLayerIds = exists
    ? current.filter((id) => id !== layerId)
    : [...current, layerId]
  return {
    selectedLayerIds,
    selectedLayerId: primarySelectedLayerId(selectedLayerIds),
  }
}

/** Keep selection ids that still exist in the layer list. */
export function sanitizeSelectedLayerIds(
  selectedLayerId: string | null | undefined,
  selectedLayerIds: string[] | undefined,
  layerIds: string[],
): Pick<VisualizerSettings, 'selectedLayerId' | 'selectedLayerIds'> {
  const idSet = new Set(layerIds)
  const fromArray = (selectedLayerIds ?? []).filter((id) => idSet.has(id))
  const unique = fromArray.filter((id, index, list) => list.indexOf(id) === index)
  if (unique.length > 0) {
    const primary =
      selectedLayerId && unique.includes(selectedLayerId)
        ? selectedLayerId
        : primarySelectedLayerId(unique)
    const ordered = primary
      ? [...unique.filter((id) => id !== primary), primary]
      : unique
    return { selectedLayerId: primary, selectedLayerIds: ordered }
  }
  if (selectedLayerId && idSet.has(selectedLayerId)) {
    return { selectedLayerId, selectedLayerIds: [selectedLayerId] }
  }
  return { selectedLayerId: null, selectedLayerIds: [] }
}
