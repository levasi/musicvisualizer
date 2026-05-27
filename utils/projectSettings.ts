import {
  createImageLayer,
  createTextLayer,
  type ImageLayer,
  type TextLayer,
  type VisualizerLayer,
} from '~/types/layers'
import {
  DEFAULT_SETTINGS,
  type VisualizerSettings,
} from '~/types/visualizer'
import { normalizeLayerParamModulations } from '~/utils/layerParamModulation'

function normalizeLayer(layer: VisualizerLayer): VisualizerLayer {
  const paramModulations = normalizeLayerParamModulations(layer.type, layer.paramModulations)

  if (layer.type === 'image') {
    const img = layer as ImageLayer
    return {
      ...createImageLayer(img),
      id: img.id,
      imageUrl: img.imageUrl ?? null,
      paramModulations,
    }
  }
  if (layer.type === 'text') {
    const text = layer as TextLayer
    return {
      ...createTextLayer(text),
      id: text.id,
      paramModulations,
    }
  }
  return layer
}

/** Ensure every studio parameter and layer field is present before save/load. */
export function normalizeVisualizerSettings(
  input: Partial<VisualizerSettings> | VisualizerSettings,
): VisualizerSettings {
  const merged = {
    ...DEFAULT_SETTINGS,
    ...input,
    postFX: { ...DEFAULT_SETTINGS.postFX, ...input.postFX },
    camera: { ...DEFAULT_SETTINGS.camera, ...input.camera },
    timeline: { ...DEFAULT_SETTINGS.timeline, ...input.timeline },
  }

  return {
    ...merged,
    layers: (merged.layers ?? []).map(normalizeLayer),
    selectedLayerId:
      merged.selectedLayerId
      && (merged.layers ?? []).some(l => l.id === merged.selectedLayerId)
        ? merged.selectedLayerId
        : null,
  }
}
