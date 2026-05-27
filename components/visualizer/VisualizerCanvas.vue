<script setup lang="ts">
import { renderPreset } from '~/components/visualizer/presets'
import type { AnalyserFrame, LegacyVisualizerPreset, VisualizerSettings } from '~/types/visualizer'

const props = defineProps<{
  preset: LegacyVisualizerPreset
  settings: VisualizerSettings
  frame: AnalyserFrame | null
  isPlaying: boolean
  albumImageUrl?: string | null
}>()

const aspectRatio = computed(() => props.settings.aspectRatio)
const { outerRef, boxSize, boxStyle, isReady, updateSize } = usePreviewViewport(aspectRatio)

const canvasRef = ref<HTMLCanvasElement | null>(null)
const albumImage = ref<HTMLImageElement | null>(null)
let animationId = 0

const dpr = import.meta.client ? Math.min(window.devicePixelRatio || 1, 2) : 1

function resizeCanvas() {
  const canvas = canvasRef.value
  if (!canvas || !isReady.value) return

  const { width: logicalW, height: logicalH } = boxSize.value
  canvas.width = logicalW * dpr
  canvas.height = logicalH * dpr
  canvas.style.width = `${logicalW}px`
  canvas.style.height = `${logicalH}px`

  const ctx = canvas.getContext('2d')
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return

  const ctx = canvas.getContext('2d')
  if (!ctx || !props.frame?.bands) return

  const width = canvas.width / dpr
  const height = canvas.height / dpr

  renderPreset(props.preset, {
    ctx,
    width,
    height,
    frame: props.frame,
    settings: props.settings,
    albumImage: albumImage.value,
  })
}

function loop() {
  if (props.isPlaying && props.frame) {
    draw()
  }
  animationId = requestAnimationFrame(loop)
}

watch(
  () => props.albumImageUrl,
  (url) => {
    if (!url) {
      albumImage.value = null
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => { albumImage.value = img }
    img.src = url
  },
  { immediate: true },
)

watch(
  () => [props.preset, props.settings.aspectRatio, boxSize.value] as const,
  () => nextTick(resizeCanvas),
)

watch(isReady, (ready) => {
  if (ready) nextTick(resizeCanvas)
})

onMounted(() => {
  updateSize()
  resizeCanvas()
  animationId = requestAnimationFrame(loop)
})

onUnmounted(() => {
  cancelAnimationFrame(animationId)
})

defineExpose({
  getCanvas: () => canvasRef.value,
  resizeCanvas: () => {
    updateSize()
    resizeCanvas()
  },
  draw,
})
</script>

<template>
  <div
    ref="outerRef"
    class="preview-viewport visualizer-canvas-container"
  >
    <div
      class="preview-canvas-box"
      :style="{
        ...boxStyle,
        backgroundColor: settings.backgroundColor,
        backgroundImage: settings.backgroundImage ? `url(${settings.backgroundImage})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }"
    >
      <canvas
        ref="canvasRef"
        aria-label="Music visualizer canvas"
      />
    </div>
  </div>
</template>
