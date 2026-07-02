'use client'

import { useCallback, useState } from 'react'
import {
  DEFAULT_SETTINGS,
  type VisualizerPreset,
  type VisualizerSettings,
} from '@/types/visualizer'
import {
  mergeVisualizerSettingsPatch,
  normalizeVisualizerSettings,
} from '@/utils/projectSettings'

/**
 * Visualizer settings with merge support for embed props / URL params.
 */
export function useVisualizerSettings(initial?: Partial<VisualizerSettings>) {
  const [settings, setSettings] = useState<VisualizerSettings>({
    ...DEFAULT_SETTINGS,
    ...initial,
  })
  const [preset, setPresetState] = useState<VisualizerPreset>('neon-pulse')

  const updateSettings = useCallback((partial: Partial<VisualizerSettings>) => {
    setSettings((prev) => mergeVisualizerSettingsPatch(prev, partial))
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
