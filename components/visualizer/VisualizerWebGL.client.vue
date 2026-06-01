<script setup lang="ts">
import { VisualEngine } from '~/engine'
import type { AudioReactiveState, CinematicPreset, VisualizerSettings } from '~/types/visualizer'

const props = defineProps<{
  preset: CinematicPreset
  settings: VisualizerSettings
  audio: AudioReactiveState
  frequencyData: Uint8Array | null
  sampleRate?: number
  fftSize?: number
  isPlaying: boolean
  transparent?: boolean
}>()

const aspectRatio = computed(() => props.settings.aspectRatio)

const { outerRef, boxSize, boxStyle, isReady, updateSize } = usePreviewViewport(aspectRatio)

const containerRef = ref<HTMLDivElement | null>(null)
let engine: VisualEngine | null = null

function initEngine() {
  if (!containerRef.value || engine || !isReady.value) return
  engine = new VisualEngine({
    container: containerRef.value,
    settings: props.settings,
    preset: props.preset,
    transparent: props.transparent,
  })
  engine.setAudio(
    props.audio,
    props.frequencyData ?? undefined,
    props.sampleRate,
    props.fftSize,
  )
  engine.start()
}

watch(isReady, (ready) => {
  if (ready) nextTick(() => {
    initEngine()
    engine?.resize()
  })
}, { immediate: true })

watch(
  () => props.preset,
  (p) => { engine?.setPreset(p) },
)

watch(
  () => props.settings,
  (s) => { engine?.setSettings(s) },
  { deep: true },
)

watch(
  () => [props.audio, props.frequencyData, props.sampleRate, props.fftSize, props.isPlaying] as const,
  () => {
    if (engine && props.isPlaying) {
      engine.setAudio(
        props.audio,
        props.frequencyData ?? undefined,
        props.sampleRate,
        props.fftSize,
      )
    }
  },
)

watch(
  () => props.settings.artworkImage || props.settings.backgroundImage,
  (url) => { if (url && engine) engine.loadImage(url) },
)

watch(
  () => [boxSize.value.width, boxSize.value.height, props.settings.aspectRatio] as const,
  () => nextTick(() => engine?.resize()),
)

onMounted(() => {
  nextTick(() => {
    updateSize()
    initEngine()
  })
})

onUnmounted(() => {
  engine?.dispose()
  engine = null
})

defineExpose({
  loadImage: (url: string, layerId?: string) => engine?.loadImage(url, layerId),
  captureFrame: () => engine?.captureFrame() ?? Promise.resolve(null),
  getCanvas: () => engine?.getCanvas() ?? null,
  resize: () => {
    updateSize()
    engine?.resize()
  },
})
</script>

<template>
  <div
    ref="outerRef"
    class="preview-viewport visualizer-webgl"
    :class="transparent ? 'bg-transparent' : ''"
    aria-label="Cinematic music visualizer"
  >
    <div
      ref="containerRef"
      class="preview-canvas-box"
      :style="boxStyle"
    />
  </div>
</template>
