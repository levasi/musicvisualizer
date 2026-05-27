import { toRaw } from 'vue'
import type { VisualizerSettings } from '~/types/visualizer'

/**
 * Deep-clone settings for serialization.
 * Uses JSON round-trip because structuredClone fails on Vue proxies and some layer arrays.
 */
export function cloneVisualizerSettings(settings: VisualizerSettings): VisualizerSettings {
  return JSON.parse(JSON.stringify(toRaw(settings))) as VisualizerSettings
}
