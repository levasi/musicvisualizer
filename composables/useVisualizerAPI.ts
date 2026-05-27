import type { VisualizerAPI, VisualizerPreset, VisualizerSettings } from '~/types/visualizer'

/** Register MusicVisualizer instance as global embed API */
export function useVisualizerAPI(instance: Ref<VisualizerAPI | null>) {
  const apiRef = inject<Ref<VisualizerAPI | null>>('visualizerAPIRef', ref(null))

  watch(instance, (inst) => {
    apiRef.value = inst
  }, { immediate: true })
}
