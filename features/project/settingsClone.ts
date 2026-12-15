import type { VisualizerSettings } from '@/types/visualizer'

/** Deep-clone settings for serialization. */
export function cloneVisualizerSettings(settings: VisualizerSettings): VisualizerSettings {
  return JSON.parse(JSON.stringify(settings)) as VisualizerSettings
}
