<script setup lang="ts">
/**
 * Embed route — query-driven config, postMessage + window.visualizerAPI
 *
 * /embed/visualizer?preset=neon-pulse&embed=transparent&autoplay=true&audio=/track.mp3
 */
import { parseEmbedQuery } from '~/utils/frequencyBands'
import { DEFAULT_TRACK_URL } from '~/utils/defaultTrack'
import { PRESET_LIST, type VisualizerPreset, type VisualizerSettings } from '~/types/visualizer'

definePageMeta({ layout: false })

const route = useRoute()
const visualizerRef = ref<import('~/types/visualizer').VisualizerAPI | null>(null)
const parsed = computed(() => parseEmbedQuery(route.query))

const preset = ref<VisualizerPreset>(
  (parsed.value.preset as VisualizerPreset) || 'neon-pulse',
)
const settings = ref<Partial<VisualizerSettings>>({
  renderMode: 'webgl',
  ...parsed.value.settings,
})
const audioUrl = ref<string | null>(parsed.value.audioUrl ?? DEFAULT_TRACK_URL)
const autoplay = ref(parsed.value.autoplay ?? false)

const validPresets = PRESET_LIST.map(p => p.id)

watch(
  () => route.query,
  () => {
    const p = parseEmbedQuery(route.query)
    if (p.preset && validPresets.includes(p.preset as VisualizerPreset)) {
      preset.value = p.preset as VisualizerPreset
    }
    settings.value = { ...settings.value, ...p.settings }
    if (p.audioUrl) audioUrl.value = p.audioUrl
    if (p.autoplay !== undefined) autoplay.value = p.autoplay
  },
  { deep: true },
)

const transparent = computed(() => settings.value.embedDisplayMode === 'transparent')

useHead({
  title: 'Visualizer Embed',
  bodyAttrs: {
    class: transparent.value ? 'embed-root overflow-hidden' : 'embed-root bg-black overflow-hidden',
  },
})

const { postToParent } = useEmbedMessaging({
  onPlay: () => visualizerRef.value?.play(),
  onPause: () => visualizerRef.value?.pause(),
  onRestart: () => visualizerRef.value?.restart(),
  onChangePreset: (p) => {
    if (validPresets.includes(p as VisualizerPreset)) {
      preset.value = p as VisualizerPreset
      visualizerRef.value?.setPreset(p as VisualizerPreset)
    }
  },
  onUpdateSettings: (s) => {
    settings.value = { ...settings.value, ...(s as Partial<VisualizerSettings>) }
    visualizerRef.value?.updateSettings(s as Partial<VisualizerSettings>)
  },
  onLoadAudio: (url) => {
    audioUrl.value = url
    visualizerRef.value?.loadAudio(url)
  },
  onLoadImage: (url) => visualizerRef.value?.loadImage(url),
  onSetIntensity: (value) => visualizerRef.value?.updateSettings({ intensity: value }),
})

useVisualizerAPI(visualizerRef)

function onPlaying() { postToParent({ type: 'playing' }) }
function onPaused() { postToParent({ type: 'paused' }) }
function onTimeupdate(payload: { currentTime: number; duration: number; progress: number }) {
  postToParent({ type: 'timeupdate', payload })
}
</script>

<template>
  <div
    class="w-screen h-screen embed-root"
    :class="transparent ? 'bg-transparent' : 'bg-black'"
  >
    <MusicVisualizer
      ref="visualizerRef"
      :audio-url="audioUrl"
      :preset="preset"
      :settings="settings"
      :autoplay="autoplay"
      :show-controls="false"
      :embed-mode="true"
      @playing="onPlaying"
      @paused="onPaused"
      @timeupdate="onTimeupdate"
    />
  </div>
</template>
