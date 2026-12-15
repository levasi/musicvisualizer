'use client'

import { useCallback, useState } from 'react'
import {
  DEFAULT_SETTINGS,
  type VisualizerPreset,
  type VisualizerSettings,
} from '@/types/visualizer'
import {
  mergeVisualizerSettingsPatch,
  migrateLegacyLayers,
  normalizeVisualizerSettings,
} from '@/features/project/projectSettings'

export type VisualizerSettingsPatch =
  | Partial<VisualizerSettings>
  | ((prev: VisualizerSettings) => Partial<VisualizerSettings>)

/**
 * Visualizer settings with merge support for embed props / URL params.
 */
export function useVisualizerSettings(initial?: Partial<VisualizerSettings>) {
  const [settings, setSettings] = useState<VisualizerSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...initial,
    layers: migrateLegacyLayers(initial?.layers ?? DEFAULT_SETTINGS.layers),
  }))
  const [preset, setPresetState] = useState<VisualizerPreset>('neon-pulse')

  const updateSettings = useCallback((partial: VisualizerSettingsPatch) => {
    setSettings((prev) =>
      mergeVisualizerSettingsPatch(
        prev,
        typeof partial === 'function' ? partial(prev) : partial,
      ),
    )
  }, [])

  const setPreset = useCallback((value: VisualizerPreset) => {
    setPresetState(value)
  }, [])

  const resetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS })
  }, [])

  const loadSettings = useCallback((next: VisualizerSettings) => {
    setSettings(normalizeVisualizerSettings(next))
  }, [])

  return {
    settings,
    preset,
    updateSettings,
    setPreset,
    resetSettings,
    loadSettings,
  }
}
