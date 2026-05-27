<script setup lang="ts">
import type { FrequencySpectrumFrame } from '~/types/frequencySpectrum'
import type { MusicVisualizerProject } from '~/types/project'
import type { VisualizerPreset, VisualizerSettings } from '~/types/visualizer'
import { DEFAULT_TRACK_URL } from '~/utils/defaultTrack'
import type { ExportStatus } from '~/composables/useVisualizationExport'
import { mergeProjectSettings } from '~/utils/projectFile'

useHead({ title: 'Music Visualizer — Cinematic Studio' })

const visualizerRef = ref<{
  loadFile: (file: File) => Promise<void>
  getLedLevels: () => Record<string, number>
  getFrequencyFrame: () => FrequencySpectrumFrame | null
  getAudioBlob: () => Promise<{ blob: Blob; name: string } | null>
  applyProject: (project: MusicVisualizerProject) => Promise<void>
  loadImage: (url: string, layerId?: string) => void
  updateSettings: (s: Partial<VisualizerSettings>) => void
  setPreset: (p: VisualizerPreset) => void
  exportFullVideo: () => Promise<void>
  exportSnapshot: () => Promise<void>
  stopExportEarly: () => Promise<void>
  exportStatus?: ExportStatus
  exportProgress?: number
  exportError?: string | null
  isReady?: boolean | { value?: boolean }
  state?: {
    isPlaying: boolean
    isReady: boolean
    currentTime: number
    duration: number
    progress: number
  }
  fileName?: string
  play?: () => Promise<void>
  pause?: () => void
  restart?: () => void
  seek?: (ratio: number) => void
  getState?: () => { preset: VisualizerPreset; settings: VisualizerSettings }
  loadAudio?: (url: string) => Promise<void>
  playbackVolume?: number
  playbackMuted?: boolean
  setPlaybackVolume?: (v: number) => void
  togglePlaybackMute?: () => void
} | null>(null)

function visualizerReady() {
  const r = visualizerRef.value?.isReady
  return typeof r === 'boolean' ? r : false
}

const canExport = computed(() => {
  const v = visualizerRef.value
  if (!v) return false
  return visualizerReady() && (v.exportStatus ?? 'idle') === 'idle'
})
const { settings, preset, updateSettings, setPreset, loadSettings } = useVisualizerSettings({
  layers: [],
  selectedLayerId: null,
})
const hasAudio = ref(true)

function readLedLevels() {
  return visualizerRef.value?.getLedLevels() ?? {}
}

function readFrequencyFrame() {
  return visualizerRef.value?.getFrequencyFrame() ?? null
}

function syncVisualizerSettings() {
  visualizerRef.value?.updateSettings({ ...settings })
}

async function applyLoadedProject(project: MusicVisualizerProject) {
  const next = mergeProjectSettings(project)
  loadSettings(next)
  setPreset(project.preset)
  syncVisualizerSettings()
  visualizerRef.value?.setPreset(project.preset)
  await visualizerRef.value?.applyProject(project)
  hasAudio.value = !!project.audio
}

const {
  menuOpen,
  projects,
  projectsLoading,
  busy: projectBusy,
  message: projectMessage,
  currentProjectId,
  projectName,
  isDirty,
  saveAsMode,
  currentLabel,
  isLoggedIn,
  markDirty,
  toggleMenu,
  save: saveProject,
  renameProjectById,
  setDraftProjectName,
  startSaveAs,
  openProject,
  removeProject,
  createNew,
  goToLogin,
} = useStudioProjects({
  visualizerRef,
  settings,
  preset,
  loadSettings,
  setPreset,
  syncVisualizerSettings,
  applyLoadedProject,
  onNewProject: async () => {
    hasAudio.value = true
    await visualizerRef.value?.loadAudio?.(DEFAULT_TRACK_URL)
  },
})

async function onFileSelect(file: File) {
  hasAudio.value = true
  markDirty()
  await visualizerRef.value?.loadFile(file)
}

function onSettingsPatch(partial: Partial<VisualizerSettings>) {
  updateSettings(partial)
  visualizerRef.value?.updateSettings(partial)
  markDirty()
}

function onLayerImage({ layerId, url }: { layerId: string; url: string }) {
  markDirty()
  visualizerRef.value?.loadImage(url, layerId)
}

function onPresetChange(p: VisualizerPreset) {
  setPreset(p)
  visualizerRef.value?.setPreset(p)
  markDirty()
}

</script>

<template>
  <div class="studio-shell h-dvh max-h-dvh flex flex-col overflow-hidden bg-[#050508]">
    <header class="shrink-0 border-b border-white/5 px-4 py-3 lg:px-8">
      <div class="max-w-[1800px] mx-auto flex items-center justify-between">
        <div>
          <h1
            class="font-display text-xl font-bold tracking-tight bg-gradient-to-r from-[#ff2d95] to-[#4d9fff] bg-clip-text text-transparent">
            Cinematic Visualizer
          </h1>
          <p class="text-sm text-gray-500 mt-0.5">
            WebGL shaders · GPU particles · Post-processing · Music-reactive artwork
          </p>
        </div>
        <div class="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
          <ProjectMenu
            v-model:open="menuOpen"
            :project-name="projectName"
            :projects="projects"
            :projects-loading="projectsLoading"
            :busy="projectBusy"
            :current-project-id="currentProjectId"
            :is-dirty="isDirty"
            :save-as-mode="saveAsMode"
            :current-label="currentLabel"
            :is-logged-in="isLoggedIn"
            @rename-project="renameProjectById($event.id, $event.name)"
            @set-draft-name="setDraftProjectName($event)"
            @save="saveProject()"
            @save-as="startSaveAs()"
            @new="createNew()"
            @open="openProject($event)"
            @delete="removeProject($event.id, $event.name)"
            @login="goToLogin()"
            @toggle="toggleMenu()"
          />

          <div v-if="visualizerRef?.exportStatus && visualizerRef.exportStatus !== 'idle'"
            class="hidden sm:flex items-center gap-2 min-w-[140px]">
            <div class="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden w-24">
              <div class="h-full bg-gradient-to-r from-accent to-accent-glow transition-all duration-150"
                :style="{ width: `${(visualizerRef.exportProgress ?? 0) * 100}%` }" />
            </div>
            <span class="text-[10px] text-gray-400 whitespace-nowrap">
              {{ visualizerRef.exportStatus === 'recording' ? 'Recording…' : 'Encoding…' }}
            </span>
          </div>

          <button v-if="visualizerRef?.exportStatus === 'recording'" type="button"
            class="btn-ghost text-sm text-red-300" @click="visualizerRef?.stopExportEarly()">
            Stop
          </button>

          <button type="button" class="btn-primary text-sm px-4" :disabled="!canExport"
            title="Export full visualization with audio (WebM)" @click="visualizerRef?.exportFullVideo()">
            Export video
          </button>

          <button type="button" class="btn-ghost text-sm hidden sm:inline-flex"
            :disabled="!!visualizerRef?.exportStatus && visualizerRef.exportStatus !== 'idle'"
            title="Export current frame as PNG" @click="visualizerRef?.exportSnapshot()">
            PNG
          </button>

          <NuxtLink to="/embed/visualizer?preset=neon-pulse&embed=transparent" target="_blank"
            class="btn-ghost text-sm hidden md:inline-flex">
            Embed →
          </NuxtLink>

          <div class="w-px h-6 bg-white/10 hidden sm:block" aria-hidden="true" />

          <AuthNav />
        </div>
      </div>
      <p v-if="projectMessage || visualizerRef?.exportError" class="max-w-[1800px] mx-auto mt-2 text-xs text-right"
        :class="projectMessage?.startsWith('Could') || projectMessage?.startsWith('Sign in') || visualizerRef?.exportError ? 'text-red-400' : projectMessage?.includes('not embedded') || projectMessage?.includes('Audio was') ? 'text-amber-400/90' : 'text-gray-500'">
        {{ projectMessage || visualizerRef?.exportError }}
      </p>
    </header>

    <main
      class="flex-1 min-h-0 flex flex-col xl:flex-row max-w-[1800px] mx-auto w-full p-3 lg:p-5 gap-3 overflow-hidden">
      <aside
        class="studio-sidebar-scroll w-full xl:w-[320px] shrink-0 flex flex-col gap-3 min-h-0 max-h-[38vh] xl:max-h-none overflow-y-auto">
        <AudioUploader @select="onFileSelect" />
        <LayersPanel :settings="settings" class="shrink-0" @update:settings="onSettingsPatch"
          @layer-image="onLayerImage" />
        <StudioControlPanel :settings="settings" :preset="preset" class="flex-1 min-h-0"
          @update:settings="onSettingsPatch" @update:preset="onPresetChange" />
      </aside>

      <section class="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
        <div class="panel flex-1 min-h-0 overflow-hidden relative border-white/10">
          <MusicVisualizer ref="visualizerRef" :audio-url="DEFAULT_TRACK_URL" :preset="preset" :settings="settings"
            :autoplay="true" :show-controls="false" class="h-full min-h-0" />
          <div v-if="!hasAudio" class="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <p class="text-gray-500 text-sm bg-black/80 px-4 py-2 rounded-lg border border-white/10 backdrop-blur">
              Upload audio to start the visual engine
            </p>
          </div>
        </div>

        <AudioPlayer
          v-if="visualizerRef?.state"
          class="shrink-0"
          :is-playing="visualizerRef.state.isPlaying"
          :is-ready="visualizerRef.state.isReady"
          :current-time="visualizerRef.state.currentTime"
          :duration="visualizerRef.state.duration"
          :progress="visualizerRef.state.progress"
          :file-name="visualizerRef.fileName ?? ''"
          :volume="visualizerRef?.playbackVolume ?? 1"
          :muted="visualizerRef?.playbackMuted ?? false"
          @play="visualizerRef.play?.()"
          @pause="visualizerRef.pause?.()"
          @restart="visualizerRef.restart?.()"
          @seek="visualizerRef.seek?.($event)"
          @update:volume="visualizerRef.setPlaybackVolume?.($event)"
          @toggle-mute="visualizerRef.togglePlaybackMute?.()"
        />

        <div class="studio-sidebar-scroll flex flex-col gap-2 min-h-0 overflow-y-auto shrink-0 max-h-[38vh] xl:max-h-[42vh]">
        <AudioFrequencyGraph :get-frame="readFrequencyFrame" class="shrink-0" />

        <AudioHitLeds :get-led-levels="readLedLevels" :sensitivity="settings.hitLedSensitivity"
          :kick-sensitivity="settings.kickSensitivity" :kick-frequency-hz="settings.kickFrequencyHz"
          :kick-band-half-width-hz="settings.kickBandHalfWidthHz"
          :snare-sensitivity="settings.snareSensitivity" :snare-frequency-hz="settings.snareFrequencyHz"
          :snare-band-half-width-hz="settings.snareBandHalfWidthHz" class="shrink-0"
          @update:sensitivity="onSettingsPatch({ hitLedSensitivity: $event })"
          @update:kick-sensitivity="onSettingsPatch({ kickSensitivity: $event })"
          @update:kick-frequency-hz="onSettingsPatch({ kickFrequencyHz: $event })"
          @update:kick-band-half-width-hz="onSettingsPatch({ kickBandHalfWidthHz: $event })"
          @update:snare-sensitivity="onSettingsPatch({ snareSensitivity: $event })"
          @update:snare-frequency-hz="onSettingsPatch({ snareFrequencyHz: $event })"
          @update:snare-band-half-width-hz="onSettingsPatch({ snareBandHalfWidthHz: $event })" />
        </div>
      </section>
    </main>

    <footer
      class="shrink-0 border-t border-white/5 px-4 py-2 text-center text-[10px] text-gray-600 space-y-0.5 hidden sm:block">
      <!-- <p>
API:
<code class="text-accent-glow/90">window.visualizerAPI.setPreset('liquid-bass')</code>
</p>
<p>
Embed:
<code class="text-accent-glow/90">/embed/visualizer?preset=trap-nation&amp;embed=transparent</code>
</p> -->
    </footer>
  </div>
</template>
