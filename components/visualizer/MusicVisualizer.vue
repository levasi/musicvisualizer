<script setup lang="ts">
import type {
  AnalyserFrame,
  AudioReactiveState,
  LegacyVisualizerPreset,
  MusicVisualizerProps,
  VisualizerPreset,
  VisualizerSettings,
} from '~/types/visualizer'
import { isCinematicPreset } from '~/types/visualizer'
import type { ImageLayer } from '~/types/layers'
import { updateLayer } from '~/utils/layers'
import { createEmptyReactive } from '~/utils/audioAnalysis'
import type { MusicVisualizerProject } from '~/types/project'
import { DEFAULT_TRACK_NAME, DEFAULT_TRACK_URL } from '~/utils/defaultTrack'
import { projectAudioToFile } from '~/utils/projectFile'
import { cloneVisualizerSettings } from '~/utils/settingsClone'

const props = withDefaults(defineProps<MusicVisualizerProps>(), {
  audioUrl: null,
  preset: 'neon-pulse',
  settings: () => ({}),
  autoplay: false,
  showControls: true,
  embedMode: false,
})

const emit = defineEmits<{
  ready: []
  playing: []
  paused: []
  timeupdate: [payload: { currentTime: number; duration: number; progress: number }]
  ended: []
  'update:preset': [VisualizerPreset]
  'update:settings': [Partial<VisualizerSettings>]
}>()

const { settings, preset, updateSettings, setPreset } = useVisualizerSettings({
  ...props.settings,
})

const smoothingRef = computed(() => settings.smoothing)
const essentiaEnabledRef = computed(() => settings.essentiaEnabled)
const essentiaHzRef = computed(() => settings.essentiaAnalysisHz)
const hitLedSensitivityRef = computed(() => settings.hitLedSensitivity)
const kickSensitivityRef = computed(() => settings.kickSensitivity)
const kickFrequencyHzRef = computed(() => settings.kickFrequencyHz)
const kickBandHalfWidthHzRef = computed(() => settings.kickBandHalfWidthHz)
const snareSensitivityRef = computed(() => settings.snareSensitivity)
const snareFrequencyHzRef = computed(() => settings.snareFrequencyHz)
const snareBandHalfWidthHzRef = computed(() => settings.snareBandHalfWidthHz)
const analyzer = useAudioAnalyzer({ smoothing: smoothingRef })
const audioReactive = useAudioReactive({
  smoothing: smoothingRef,
  essentiaEnabled: essentiaEnabledRef,
  essentiaAnalysisHz: essentiaHzRef,
  hitLedSensitivity: hitLedSensitivityRef,
  kickSensitivity: kickSensitivityRef,
  kickFrequencyHz: kickFrequencyHzRef,
  kickBandHalfWidthHz: kickBandHalfWidthHzRef,
  snareSensitivity: snareSensitivityRef,
  snareFrequencyHz: snareFrequencyHzRef,
  snareBandHalfWidthHz: snareBandHalfWidthHzRef,
})
const audioEl = ref<HTMLAudioElement | null>(null)
const previewRef = ref<HTMLDivElement | null>(null)
const webglRef = ref<{
  loadImage: (url: string, layerId?: string) => void
  captureFrame: () => Promise<Blob | null>
  getCanvas: () => HTMLCanvasElement | null
  resize: () => void
} | null>(null)
const canvasRef = ref<{ getCanvas: () => HTMLCanvasElement | null; resizeCanvas: () => void } | null>(null)

function getExportCanvas(): HTMLCanvasElement | null {
  if (useWebGL.value) return webglRef.value?.getCanvas() ?? null
  return canvasRef.value?.getCanvas() ?? null
}

const {
  status: exportStatus,
  progress: exportProgress,
  error: exportError,
  exportFullVideo,
  stopExportEarly,
  exportSnapshot,
  isExporting,
} = useVisualizationExport({
  getCanvas: getExportCanvas,
  getAudioElement: () => audioEl.value,
  getTrackTitle: () => {
    const name = fileName.value.replace(/\.[^/.]+$/, '').trim()
    return name || 'visualizer'
  },
  isReady: () => analyzer.state.isReady,
  play: () => analyzer.play(),
  pause: () => analyzer.pause(),
  restart: () => analyzer.restart(),
  seekStart: () => {
    if (audioEl.value) audioEl.value.currentTime = 0
  },
})

const { isFullscreen, isSupported, toggle: toggleFullscreen } = useFullscreenPreview(previewRef)

const fileName = ref('')
const albumArtUrl = ref<string | null>(null)
const currentFrame = ref<AnalyserFrame | null>(null)
const emptyReactive = createEmptyReactive()

const useWebGL = computed(() => settings.renderMode === 'webgl')

const cinematicPreset = computed(() =>
  isCinematicPreset(preset.value) ? preset.value : 'neon-pulse',
)

const legacyPreset = computed((): LegacyVisualizerPreset =>
  isCinematicPreset(preset.value) ? 'circular' : preset.value,
)

const transparentEmbed = computed(() =>
  props.embedMode && settings.embedDisplayMode === 'transparent',
)

let rafId = 0
let gesturePlayBound = false

function bindGesturePlay() {
  if (gesturePlayBound || !import.meta.client) return
  gesturePlayBound = true
  const resume = async () => {
    document.removeEventListener('click', resume)
    document.removeEventListener('keydown', resume)
    if (analyzer.state.isReady && !analyzer.state.isPlaying) {
      await analyzer.play().catch(() => {})
    }
  }
  document.addEventListener('click', resume, { once: true })
  document.addEventListener('keydown', resume, { once: true })
}

function resizePreview() {
  nextTick(() => {
    webglRef.value?.resize()
    canvasRef.value?.resizeCanvas()
  })
}

watch(isFullscreen, () => {
  resizePreview()
  requestAnimationFrame(() => resizePreview())
})

watch(() => props.preset, (v) => { if (v) setPreset(v) }, { immediate: true })
watch(() => props.settings, (v) => { if (v && Object.keys(v).length) updateSettings(v) }, { deep: true })
watch(() => settings.projectBpm, () => {
  // Recalibrate beat/snare timing when the override changes.
  audioReactive.reset()
})

async function onFileSelect(file: File) {
  fileName.value = file.name
  albumArtUrl.value = null
  audioReactive.reset()
  await analyzer.loadFromFile(file)
  if (props.autoplay) await analyzer.play()
}

function reloadEngineImages() {
  if (!useWebGL.value) return
  if (settings.backgroundImage) {
    webglRef.value?.loadImage(settings.backgroundImage)
  }
  for (const layer of settings.layers ?? []) {
    if (layer.type !== 'image') continue
    const url = (layer as ImageLayer).imageUrl
    if (url) webglRef.value?.loadImage(url, layer.id)
  }
}

async function applyProject(project: MusicVisualizerProject) {
  audioReactive.reset()
  if (project.audio) {
    await onFileSelect(projectAudioToFile(project.audio))
  } else if (props.audioUrl) {
    await loadAudioUrl(props.audioUrl)
  }
  await nextTick()
  reloadEngineImages()
}

async function loadAudioUrl(url: string) {
  fileName.value = url.includes('reverent-bit')
    ? DEFAULT_TRACK_NAME
    : url.split('/').pop() ?? 'Remote track'
  audioReactive.reset()
  await analyzer.loadFromUrl(url)
  if (props.autoplay) {
    try {
      await analyzer.play()
    } catch {
      bindGesturePlay()
    }
  }
}

function loadImage(url: string, layerId?: string) {
  albumArtUrl.value = url
  const layers = settings.layers ?? []
  const targetId = layerId
    ?? settings.selectedLayerId
    ?? layers.find(l => l.type === 'image')?.id
  if (targetId) {
    updateSettings({
      layers: updateLayer(layers, targetId, { imageUrl: url }),
      selectedLayerId: targetId,
    })
  } else {
    updateSettings({ artworkImage: url })
  }
  webglRef.value?.loadImage(url, targetId)
}

const hasLayerContent = computed(() =>
  (settings.layers ?? []).some((l) => {
    if (!l.visible) return false
    if (l.type === 'image') return !!(l as import('~/types/layers').ImageLayer).imageUrl
    if (l.type === 'text') return !!(l as import('~/types/layers').TextLayer).text.trim()
    return false
  }),
)
const canvasIsBlank = computed(() => useWebGL.value && !hasLayerContent.value)

function buildFrame(): AnalyserFrame {
  return {
    frequencyData: analyzer.frequencyData.value,
    waveformData: analyzer.waveformData.value,
    bands: { ...analyzer.smoothedBands.value },
    reactive: { ...audioReactive.smoothed.value },
    time: analyzer.state.currentTime,
  }
}

function isAudioRunning() {
  const el = audioEl.value
  return analyzer.state.isPlaying || !!(el && !el.paused && !el.ended && el.readyState >= 2)
}

function animationLoop() {
  if (isAudioRunning()) {
    analyzer.sampleFrame(settings.sensitivity)
    const ctx = analyzer.audioContext.value
    const node = analyzer.analyser.value
    if (ctx && node) {
      audioReactive.sample(
        analyzer.frequencyData.value,
        analyzer.waveformData.value,
        ctx.sampleRate,
        node.fftSize,
        settings.sensitivity,
        settings.kickSensitivity ?? 1,
        settings.kickFrequencyHz ?? 60,
        settings.kickBandHalfWidthHz ?? 25,
        settings.snareSensitivity ?? 1,
        settings.snareFrequencyHz ?? 220,
        settings.snareBandHalfWidthHz ?? 100,
        settings.projectBpm ?? 0,
        analyzer.state.currentTime,
        analyzer.floatWaveformData.value,
      )
    }
    currentFrame.value = buildFrame()
  }
  rafId = requestAnimationFrame(animationLoop)
}

watch(() => props.audioUrl, async (url) => {
  if (url && audioEl.value) await loadAudioUrl(url)
})
watch(() => analyzer.state.isPlaying, (playing) => {
  if (playing) emit('playing')
  else emit('paused')
})
watch(
  () => [analyzer.state.currentTime, analyzer.state.progress],
  () => emit('timeupdate', {
    currentTime: analyzer.state.currentTime,
    duration: analyzer.state.duration,
    progress: analyzer.state.progress,
  }),
)

onMounted(async () => {
  if (!audioEl.value) return

  analyzer.attachAudioElement(audioEl.value)

  if (props.audioUrl) {
    try {
      await loadAudioUrl(props.audioUrl)
      if (props.autoplay) {
        try {
          await analyzer.play()
        } catch {
          bindGesturePlay()
        }
      }
    } catch (err) {
      console.error('[visualizer] Failed to load default track:', err)
    }
  }

  rafId = requestAnimationFrame(animationLoop)
  emit('ready')
})

function onFullscreenKey(e: KeyboardEvent) {
  if (e.key !== 'f' && e.key !== 'F') return
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
  e.preventDefault()
  toggleFullscreen()
}

onMounted(() => {
  window.addEventListener('keydown', onFullscreenKey)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onFullscreenKey)
  cancelAnimationFrame(rafId)
  analyzer.dispose()
})

const api: import('~/types/visualizer').VisualizerAPI = {
  play: () => analyzer.play(),
  pause: () => analyzer.pause(),
  restart: () => analyzer.restart(),
  loadAudio: loadAudioUrl,
  loadImage,
  setPreset: (p: VisualizerPreset) => setPreset(p),
  setIntensity: (value: number) => updateSettings({ intensity: value }),
  updateSettings: (s: Partial<VisualizerSettings>) => updateSettings(s),
  toggleFullscreen,
  exportFullVideo,
  exportSnapshot,
  stopExport: stopExportEarly,
  getState: () => ({
    preset: preset.value,
    settings: cloneVisualizerSettings(settings),
  }),
}

defineExpose({
  ...api,
  loadFile: onFileSelect,
  applyProject,
  getAudioBlob: () => analyzer.getAudioBlob(),
  getBands: () => ({ ...analyzer.smoothedBands.value }),
  getReactive: () => ({ ...audioReactive.reactive.value }),
  getLedLevels: () => ({ ...audioReactive.ledLevels.value }),
  getFrequencyFrame: () => {
    const ctx = analyzer.audioContext.value
    const node = analyzer.analyser.value
    if (!ctx || !node) return null
    return {
      data: analyzer.frequencyData.value,
      sampleRate: ctx.sampleRate,
      fftSize: node.fftSize,
      kickFrequencyHz: settings.kickFrequencyHz ?? 60,
      kickBandHalfWidthHz: settings.kickBandHalfWidthHz ?? 25,
      snareFrequencyHz: settings.snareFrequencyHz ?? 220,
      snareBandHalfWidthHz: settings.snareBandHalfWidthHz ?? 100,
      isActive: analyzer.state.isReady,
    }
  },
  captureFrame: exportSnapshot,
  toggleFullscreen,
  exportFullVideo,
  stopExportEarly,
  exportSnapshot,
  exportStatus,
  exportProgress,
  exportError,
  isExporting,
  get isReady() {
    return analyzer.state.isReady
  },
  state: analyzer.state,
  fileName,
  seek: (ratio: number) => {
    const prev = audioEl.value?.currentTime ?? 0
    analyzer.seek(ratio)
    if (audioEl.value && audioEl.value.currentTime < prev - 0.05) {
      audioReactive.reset()
    }
  },
  playbackVolume: analyzer.playbackVolume,
  playbackMuted: analyzer.playbackMuted,
  setPlaybackVolume: (v: number) => analyzer.setPlaybackVolume(v),
  togglePlaybackMute: () => analyzer.togglePlaybackMute(),
})
</script>

<template>
  <div
    class="music-visualizer flex flex-col h-full min-h-0 w-full"
    :class="[
      embedMode ? 'embed-root' : '',
      embedMode && settings.embedDisplayMode === 'minimal' ? 'minimal-embed' : '',
      transparentEmbed ? 'bg-transparent' : '',
    ]"
  >
    <audio ref="audioEl" class="hidden" preload="auto" />

    <div
      ref="previewRef"
      class="preview-stage flex-1 min-h-0 min-w-0 w-full relative overflow-hidden"
      :class="{ 'preview-stage--fs-active': isFullscreen }"
    >
      <div class="preview-stage-toolbar absolute top-3 right-3 z-30 flex items-center gap-2">
        <PreviewFullscreenButton
          v-if="isSupported"
          :is-fullscreen="isFullscreen"
          @toggle="toggleFullscreen"
        />
      </div>

      <VisualizerWebGL
        v-if="useWebGL"
        ref="webglRef"
        :preset="cinematicPreset"
        :settings="settings"
        :audio="currentFrame?.reactive ?? emptyReactive"
        :frequency-data="currentFrame?.frequencyData ?? null"
        :is-playing="analyzer.state.isPlaying"
        :transparent="transparentEmbed"
        class="absolute inset-0 h-full w-full"
      />
      <VisualizerCanvas
        v-else
        ref="canvasRef"
        :preset="legacyPreset"
        :settings="settings"
        :frame="currentFrame"
        :is-playing="analyzer.state.isPlaying"
        :album-image-url="albumArtUrl"
        class="absolute inset-0 h-full w-full"
      />
      <div
        v-if="canvasIsBlank"
        class="absolute inset-0 flex items-center justify-center pointer-events-none z-20"
      >
        <p class="text-gray-500 text-sm bg-black/70 px-4 py-2 rounded-lg border border-white/10 backdrop-blur">
          Add an image or text layer in the Layers panel
        </p>
      </div>

      <!-- Minimal controls while fullscreen (player is hidden below fold) -->
      <div
        v-if="isFullscreen"
        class="preview-fs-bar absolute bottom-0 inset-x-0 z-30 flex items-center justify-center gap-3 px-4 py-4 bg-gradient-to-t from-black/90 to-transparent"
      >
        <button
          type="button"
          class="btn-primary px-5"
          :disabled="!analyzer.state.isReady"
          @click="analyzer.state.isPlaying ? analyzer.pause() : analyzer.play()"
        >
          {{ analyzer.state.isPlaying ? 'Pause' : 'Play' }}
        </button>
        <button type="button" class="btn-ghost" @click="toggleFullscreen">
          Exit fullscreen
        </button>
      </div>
    </div>

    <template v-if="showControls && !embedMode && !isFullscreen">
      <slot name="controls">
        <div class="shrink-0">
          <AudioPlayer
            :is-playing="analyzer.state.isPlaying"
            :is-ready="analyzer.state.isReady"
            :current-time="analyzer.state.currentTime"
            :duration="analyzer.state.duration"
            :progress="analyzer.state.progress"
            :file-name="fileName"
            :volume="analyzer.playbackVolume.value"
            :muted="analyzer.playbackMuted.value"
            @play="analyzer.play()"
            @pause="analyzer.pause()"
            @restart="analyzer.restart()"
            @seek="analyzer.seek"
            @update:volume="analyzer.setPlaybackVolume($event)"
            @toggle-mute="analyzer.togglePlaybackMute()"
          />
        </div>
      </slot>
    </template>
  </div>
</template>

<style scoped>
.minimal-embed :deep(.visualizer-webgl) {
  border-radius: 0;
}

.preview-stage:fullscreen {
  width: 100vw;
  height: 100vh;
  max-width: none;
  max-height: none;
  flex: none;
  background-color: #050508;
  box-shadow: none;
}

.preview-stage:fullscreen .preview-stage-toolbar {
  top: 1rem;
  right: 1rem;
}

.preview-stage--fs-active:fullscreen :deep(.preview-viewport) {
  width: 100%;
  height: 100%;
}
</style>
