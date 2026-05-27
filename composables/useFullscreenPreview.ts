/**
 * Fullscreen API wrapper for the visualizer preview container.
 */
export function useFullscreenPreview(containerRef: Ref<HTMLElement | null>) {
  const isFullscreen = ref(false)
  /** false until mount so SSR/hydration match (fullscreen API is client-only). */
  const isSupported = ref(false)

  function syncState() {
    isFullscreen.value = document.fullscreenElement === containerRef.value
  }

  async function enter() {
    const el = containerRef.value
    if (!el || !isSupported) return
    if (document.fullscreenElement) return
    await el.requestFullscreen()
  }

  async function exit() {
    if (!document.fullscreenElement) return
    await document.exitFullscreen()
  }

  async function toggle() {
    if (isFullscreen.value) await exit()
    else await enter()
  }

  onMounted(() => {
    isSupported.value = document.fullscreenEnabled !== false
    document.addEventListener('fullscreenchange', syncState)
    syncState()
  })

  onUnmounted(() => {
    document.removeEventListener('fullscreenchange', syncState)
    if (document.fullscreenElement === containerRef.value) {
      document.exitFullscreen().catch(() => {})
    }
  })

  return { isFullscreen, isSupported, enter, exit, toggle }
}
