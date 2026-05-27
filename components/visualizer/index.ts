/**
 * Public exports for embedding in external Vue/Nuxt apps.
 * Copy components/visualizer + composables + utils + types into your project,
 * or consume via iframe / web component (see README).
 */
export { default as MusicVisualizer } from './MusicVisualizer.vue'
export { default as VisualizerCanvas } from './VisualizerCanvas.vue'
export { default as CustomizerPanel } from './CustomizerPanel.vue'
export { default as AudioPlayer } from './AudioPlayer.vue'
export { default as AudioUploader } from './AudioUploader.vue'

export * from '~/types/visualizer'
