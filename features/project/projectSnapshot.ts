import type { VisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { normalizeVisualizerSettings } from '@/features/project/projectSettings'
import { stripLayerSelection } from '@/features/project/settingsSelection'

/** Serialized project state used to tell whether the editor has unsaved changes. */
export function captureProjectSnapshot(preset: VisualizerPreset, settings: VisualizerSettings): string {
  return JSON.stringify({
    preset,
    // Selection is editor UI state — never marks the project dirty.
    settings: stripLayerSelection(normalizeVisualizerSettings(settings)),
  })
}
