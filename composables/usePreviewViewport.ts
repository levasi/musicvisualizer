import { aspectRatioToSize } from '~/utils/frequencyBands'
import type { AspectRatio } from '~/types/visualizer'

/** Size preview canvas to fit container while preserving output aspect ratio */
export function usePreviewViewport(aspectRatio: Ref<AspectRatio> | ComputedRef<AspectRatio>) {
  const outerRef = ref<HTMLElement | null>(null)
  const boxSize = ref({ width: 0, height: 0 })

  let resizeObserver: ResizeObserver | null = null

  function updateSize() {
    const el = outerRef.value
    if (!el) return
    const maxWidth = el.clientWidth
    const maxHeight = el.clientHeight
    boxSize.value = aspectRatioToSize(aspectRatio.value, maxWidth, maxHeight)
  }

  const boxStyle = computed(() => ({
    width: boxSize.value.width > 0 ? `${boxSize.value.width}px` : '100%',
    height: boxSize.value.height > 0 ? `${boxSize.value.height}px` : '100%',
    maxWidth: '100%',
    maxHeight: '100%',
  }))

  const isReady = computed(() => boxSize.value.width > 0 && boxSize.value.height > 0)

  onMounted(() => {
    updateSize()
    if (outerRef.value) {
      resizeObserver = new ResizeObserver(updateSize)
      resizeObserver.observe(outerRef.value)
    }
  })

  onUnmounted(() => {
    resizeObserver?.disconnect()
  })

  watch(aspectRatio, () => nextTick(updateSize))

  return { outerRef, boxSize, boxStyle, isReady, updateSize }
}
