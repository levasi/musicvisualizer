/**
 * Exposes window.visualizerAPI for iframe embeds and external control.
 */
export default defineNuxtPlugin(() => {
  const apiRef = ref<import('~/types/visualizer').VisualizerAPI | null>(null)

  if (import.meta.client) {
    watch(apiRef, (api) => {
      if (api) window.visualizerAPI = api
    }, { immediate: true })
  }

  return {
    provide: {
      visualizerAPIRef: apiRef,
    },
  }
})
