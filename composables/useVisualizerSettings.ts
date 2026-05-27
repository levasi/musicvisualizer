import {
  DEFAULT_SETTINGS,
  type VisualizerPreset,
  type VisualizerSettings,
} from '~/types/visualizer'
import { normalizeVisualizerSettings } from '~/utils/projectSettings'

/**
 * Reactive visualizer settings with merge support for embed props / URL params.
 */
export function useVisualizerSettings(initial?: Partial<VisualizerSettings>) {
  const settings = reactive<VisualizerSettings>({
    ...DEFAULT_SETTINGS,
    ...initial,
  })

  const preset = ref<VisualizerPreset>('neon-pulse')

  function updateSettings(partial: Partial<VisualizerSettings>) {
    Object.assign(settings, partial)
  }

  function setPreset(value: VisualizerPreset) {
    preset.value = value
  }

  function resetSettings() {
    Object.assign(settings, DEFAULT_SETTINGS)
  }

  function loadSettings(next: VisualizerSettings) {
    Object.assign(settings, normalizeVisualizerSettings(next))
  }

  return {
    settings,
    preset,
    updateSettings,
    setPreset,
    resetSettings,
    loadSettings,
  }
}
