<script setup lang="ts">
import {
  CINEMATIC_PRESET_LIST,
  LEGACY_PRESET_LIST,
  PRESET_LIST,
  type VisualizerPreset,
  type VisualizerSettings,
} from '~/types/visualizer'

const props = defineProps<{
  settings: VisualizerSettings
  preset: VisualizerPreset
}>()

const emit = defineEmits<{
  'update:settings': [value: Partial<VisualizerSettings>]
  'update:preset': [value: VisualizerPreset]
}>()

const expanded = ref<Record<string, boolean>>({
  presets: false,
  artwork: true,
  audio: false,
  post: false,
  camera: false,
  timeline: false,
  canvas: false,
})

const artworkInput = ref<HTMLInputElement | null>(null)
const bgInput = ref<HTMLInputElement | null>(null)

function patch(partial: Partial<VisualizerSettings>) {
  emit('update:settings', partial)
}

function onProjectBpmInput(e: Event) {
  const raw = Number((e.target as HTMLInputElement).value)
  const next = Number.isFinite(raw) ? raw : 0
  // 0 = auto-detect; otherwise keep inside the engine's supported range.
  const clamped = next === 0 ? 0 : Math.max(70, Math.min(200, next))
  patch({ projectBpm: clamped })
}

function patchPost(partial: Partial<VisualizerSettings['postFX']>) {
  patch({ postFX: { ...props.settings.postFX, ...partial } })
}

function patchCamera(partial: Partial<VisualizerSettings['camera']>) {
  patch({ camera: { ...props.settings.camera, ...partial } })
}

function patchTimeline(partial: Partial<VisualizerSettings['timeline']>) {
  patch({ timeline: { ...props.settings.timeline, ...partial } })
}

function onArtworkSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  patch({ artworkImage: URL.createObjectURL(file) })
}

function onBgSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  patch({ backgroundImage: URL.createObjectURL(file) })
}

function toggle(key: string) {
  expanded.value[key] = !expanded.value[key]
}

function onKey(e: KeyboardEvent) {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
  const presets = PRESET_LIST.map(p => p.id)
  const idx = presets.indexOf(props.preset)
  if (e.key === 'ArrowRight' && idx < presets.length - 1) emit('update:preset', presets[idx + 1]!)
  if (e.key === 'ArrowLeft' && idx > 0) emit('update:preset', presets[idx - 1]!)
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="studio-panel flex flex-col h-full overflow-hidden bg-[#0c0c10] border border-white/5 rounded-xl">
    <div class="px-4 py-3 border-b border-white/5 flex items-center justify-between shrink-0">
      <div>
        <h2 class="text-sm font-semibold tracking-wide text-white">Visual Engine</h2>
        <p class="text-[10px] text-gray-500 uppercase tracking-widest mt-0.5">WebGL · Post FX · Reactive</p>
      </div>
      <span class="text-[10px] px-2 py-0.5 rounded bg-accent/20 text-accent-glow font-mono">GPU</span>
    </div>

    <div class="studio-sidebar-scroll flex-1 overflow-y-auto">
      <!-- Presets -->
      <section class="border-b border-white/5">
        <button type="button" class="studio-section-header" @click="toggle('presets')">
          <span>Cinematic Presets</span>
          <span class="text-gray-500">{{ expanded.presets ? '−' : '+' }}</span>
        </button>
        <div v-show="expanded.presets" class="p-3 grid grid-cols-1 gap-1.5">
          <button
            v-for="p in CINEMATIC_PRESET_LIST"
            :key="p.id"
            type="button"
            class="studio-preset-btn"
            :class="preset === p.id ? 'studio-preset-btn--active' : ''"
            @click="emit('update:preset', p.id)"
          >
            <span class="font-medium text-sm">{{ p.label }}</span>
            <span class="text-[10px] opacity-60">{{ p.description }}</span>
          </button>
          <p class="text-[10px] text-gray-600 uppercase tracking-wider mt-2 mb-1">Classic Canvas</p>
          <button
            v-for="p in LEGACY_PRESET_LIST"
            :key="p.id"
            type="button"
            class="studio-preset-btn studio-preset-btn--small"
            :class="preset === p.id ? 'studio-preset-btn--active' : ''"
            @click="emit('update:preset', p.id)"
          >
            {{ p.label }}
          </button>
        </div>
      </section>

      <!-- Artwork -->
      <section class="border-b border-white/5">
        <button type="button" class="studio-section-header" @click="toggle('artwork')">
          <span>Artwork / Image Shader</span>
          <span class="text-gray-500">{{ expanded.artwork ? '−' : '+' }}</span>
        </button>
        <div v-show="expanded.artwork" class="p-3 space-y-2">
          <button type="button" class="btn-ghost w-full text-xs" @click="artworkInput?.click()">
            Upload album / artwork
          </button>
          <input ref="artworkInput" type="file" accept="image/*" class="hidden" @change="onArtworkSelect">
          <button type="button" class="btn-ghost w-full text-xs" @click="bgInput?.click()">
            Background image
          </button>
          <input ref="bgInput" type="file" accept="image/*" class="hidden" @change="onBgSelect">
          <div class="grid grid-cols-2 gap-2">
            <label class="studio-label">
              Primary
              <input type="color" :value="settings.primaryColor" class="studio-color" @input="patch({ primaryColor: ($event.target as HTMLInputElement).value })">
            </label>
            <label class="studio-label">
              Secondary
              <input type="color" :value="settings.secondaryColor" class="studio-color" @input="patch({ secondaryColor: ($event.target as HTMLInputElement).value })">
            </label>
          </div>
        </div>
      </section>

      <!-- Audio -->
      <section class="border-b border-white/5">
        <button type="button" class="studio-section-header" @click="toggle('audio')">
          <span>Audio Reactivity</span>
          <span class="text-gray-500">{{ expanded.audio ? '−' : '+' }}</span>
        </button>
        <div v-show="expanded.audio" class="p-3 space-y-3">
          <label class="studio-label">
            Intensity ({{ settings.intensity.toFixed(2) }})
            <input type="range" min="0.2" max="2" step="0.05" :value="settings.intensity" class="slider-track" @input="patch({ intensity: parseFloat(($event.target as HTMLInputElement).value) })">
          </label>
          <label class="studio-label">
            Project BPM ({{ settings.projectBpm === 0 ? 'Auto' : `${Math.round(settings.projectBpm)} BPM` }})
            <input
              type="number"
              min="0"
              max="200"
              step="1"
              :value="settings.projectBpm"
              class="input-field normal-case tracking-normal text-xs"
              @input="onProjectBpmInput"
            >
          </label>
          <label class="studio-label">
            Sensitivity ({{ settings.sensitivity.toFixed(1) }})
            <input type="range" min="0.5" max="3" step="0.1" :value="settings.sensitivity" class="slider-track" @input="patch({ sensitivity: parseFloat(($event.target as HTMLInputElement).value) })">
          </label>
          <label class="studio-label">
            Kick frequency ({{ Math.round(settings.kickFrequencyHz) }} Hz)
            <input type="range" min="35" max="500" step="1" :value="settings.kickFrequencyHz" class="slider-track accent-[#ff2d95]" title="Center of isolated kick band" @input="patch({ kickFrequencyHz: parseInt(($event.target as HTMLInputElement).value, 10) })">
          </label>
          <label class="studio-label">
            Kick range ± ({{ Math.round(settings.kickBandHalfWidthHz) }} Hz)
            <input type="range" min="5" max="50" step="1" :value="settings.kickBandHalfWidthHz" class="slider-track accent-[#ff2d95]" title="Detect only within center ± this Hz — narrower = more isolated" @input="patch({ kickBandHalfWidthHz: parseInt(($event.target as HTMLInputElement).value, 10) })">
          </label>
          <p class="text-[10px] text-gray-600 -mt-1 leading-snug">
            Kick hits only from {{ Math.round(Math.max(20, settings.kickFrequencyHz - settings.kickBandHalfWidthHz)) }}–{{ Math.round(Math.min(16000, settings.kickFrequencyHz + settings.kickBandHalfWidthHz)) }} Hz
          </p>
          <label class="studio-label">
            Kick detection ({{ settings.kickSensitivity.toFixed(1) }})
            <input type="range" min="0.4" max="2.5" step="0.1" :value="settings.kickSensitivity" class="slider-track accent-[#ff2d95]" title="Kick drum hit sensitivity only" @input="patch({ kickSensitivity: parseFloat(($event.target as HTMLInputElement).value) })">
          </label>
          <label class="studio-label">
            Snare frequency ({{ Math.round(settings.snareFrequencyHz) }} Hz)
            <input type="range" min="80" max="6000" step="1" :value="settings.snareFrequencyHz" class="slider-track accent-[#4d9fff]" title="Center of isolated snare band" @input="patch({ snareFrequencyHz: parseInt(($event.target as HTMLInputElement).value, 10) })">
          </label>
          <label class="studio-label">
            Snare range ± ({{ Math.round(settings.snareBandHalfWidthHz) }} Hz)
            <input type="range" min="5" max="300" step="1" :value="settings.snareBandHalfWidthHz" class="slider-track accent-[#4d9fff]" title="Detect only within center ± this Hz" @input="patch({ snareBandHalfWidthHz: parseInt(($event.target as HTMLInputElement).value, 10) })">
          </label>
          <p class="text-[10px] text-gray-600 -mt-1 leading-snug">
            Snare hits only from {{ Math.round(Math.max(20, settings.snareFrequencyHz - settings.snareBandHalfWidthHz)) }}–{{ Math.round(Math.min(16000, settings.snareFrequencyHz + settings.snareBandHalfWidthHz)) }} Hz
          </p>
          <label class="studio-label">
            Snare detection ({{ settings.snareSensitivity.toFixed(1) }})
            <input type="range" min="0.4" max="2.5" step="0.1" :value="settings.snareSensitivity" class="slider-track accent-[#4d9fff]" title="Snare drum hit sensitivity only" @input="patch({ snareSensitivity: parseFloat(($event.target as HTMLInputElement).value) })">
          </label>
          <label class="studio-label">
            Hit LED detection ({{ settings.hitLedSensitivity.toFixed(1) }})
            <input type="range" min="0.4" max="2.5" step="0.1" :value="settings.hitLedSensitivity" class="slider-track" @input="patch({ hitLedSensitivity: parseFloat(($event.target as HTMLInputElement).value) })">
          </label>
          <label class="studio-label">
            Smoothing ({{ settings.smoothing.toFixed(2) }})
            <input type="range" min="0" max="0.95" step="0.05" :value="settings.smoothing" class="slider-track" @input="patch({ smoothing: parseFloat(($event.target as HTMLInputElement).value) })">
          </label>
          <label class="flex items-center justify-between gap-2 text-sm text-gray-400 cursor-pointer">
            <span>Essentia MIR (advanced)</span>
            <input
              type="checkbox"
              class="accent-[#ff2d95]"
              :checked="settings.essentiaEnabled"
              @change="patch({ essentiaEnabled: ($event.target as HTMLInputElement).checked })"
            >
          </label>
          <label v-if="settings.essentiaEnabled" class="studio-label">
            Essentia rate ({{ settings.essentiaAnalysisHz }} Hz)
            <input
              type="range"
              min="4"
              max="20"
              step="1"
              :value="settings.essentiaAnalysisHz"
              class="slider-track"
              @input="patch({ essentiaAnalysisHz: parseInt(($event.target as HTMLInputElement).value, 10) })"
            >
          </label>
          <p v-if="settings.essentiaEnabled" class="text-[10px] text-gray-600 leading-snug">
            Runs in a background worker (~10 Hz). Disables automatically if WASM fails to load.
          </p>
          <label class="studio-label">
            Particles ({{ settings.particleCount }})
            <input type="range" min="256" max="8192" step="256" :value="settings.particleCount" class="slider-track" @input="patch({ particleCount: parseInt(($event.target as HTMLInputElement).value, 10) })">
          </label>
        </div>
      </section>

      <!-- Post FX -->
      <section class="border-b border-white/5">
        <button type="button" class="studio-section-header" @click="toggle('post')">
          <span>Post Processing</span>
          <span class="text-gray-500">{{ expanded.post ? '−' : '+' }}</span>
        </button>
        <div v-show="expanded.post" class="p-3 space-y-2">
          <label v-for="key in ['bloom', 'chromaticAberration', 'vignette', 'filmGrain', 'trail', 'godRays'] as const" :key="key" class="studio-label">
            {{ key }} ({{ settings.postFX[key].toFixed(2) }})
            <input type="range" min="0" max="1" step="0.05" :value="settings.postFX[key]" class="slider-track" @input="patchPost({ [key]: parseFloat(($event.target as HTMLInputElement).value) })">
          </label>
        </div>
      </section>

      <!-- Camera -->
      <section class="border-b border-white/5">
        <button type="button" class="studio-section-header" @click="toggle('camera')">
          <span>Camera</span>
          <span class="text-gray-500">{{ expanded.camera ? '−' : '+' }}</span>
        </button>
        <div v-show="expanded.camera" class="p-3 space-y-2">
          <label class="studio-label flex-row items-center gap-2">
            <input type="checkbox" :checked="settings.camera.autoOrbit" @change="patchCamera({ autoOrbit: ($event.target as HTMLInputElement).checked })">
            Auto orbit
          </label>
          <label class="studio-label">
            Orbit speed
            <input type="range" min="0" max="1" step="0.05" :value="settings.camera.orbitSpeed" class="slider-track" @input="patchCamera({ orbitSpeed: parseFloat(($event.target as HTMLInputElement).value) })">
          </label>
          <label class="studio-label">
            Bass shake
            <input type="range" min="0" max="1.5" step="0.05" :value="settings.camera.bassShake" class="slider-track" @input="patchCamera({ bassShake: parseFloat(($event.target as HTMLInputElement).value) })">
          </label>
        </div>
      </section>

      <!-- Timeline -->
      <section class="border-b border-white/5">
        <button type="button" class="studio-section-header" @click="toggle('timeline')">
          <span>Timeline Automation</span>
          <span class="text-gray-500">{{ expanded.timeline ? '−' : '+' }}</span>
        </button>
        <div v-show="expanded.timeline" class="p-3 space-y-2">
          <label class="studio-label flex-row items-center gap-2">
            <input type="checkbox" :checked="settings.timeline.enabled" @change="patchTimeline({ enabled: ($event.target as HTMLInputElement).checked })">
            Auto scene changes
          </label>
          <label class="studio-label">
            Bars per scene
            <input type="range" min="4" max="32" step="1" :value="settings.timeline.sceneChangeBars" class="slider-track" @input="patchTimeline({ sceneChangeBars: parseInt(($event.target as HTMLInputElement).value, 10) })">
          </label>
        </div>
      </section>

      <!-- Output -->
      <section>
        <button type="button" class="studio-section-header" @click="toggle('canvas')">
          <span>Output</span>
          <span class="text-gray-500">{{ expanded.canvas ? '−' : '+' }}</span>
        </button>
        <div v-show="expanded.canvas" class="p-3 space-y-2">
          <label class="studio-label">
            Engine
            <select :value="settings.renderMode" class="input-field" @change="patch({ renderMode: ($event.target as HTMLSelectElement).value as VisualizerSettings['renderMode'] })">
              <option value="webgl">WebGL Cinematic</option>
              <option value="canvas">Classic Canvas</option>
            </select>
          </label>
          <label class="studio-label">
            Quality
            <select :value="settings.quality" class="input-field" @change="patch({ quality: ($event.target as HTMLSelectElement).value as VisualizerSettings['quality'] })">
              <option value="auto">Auto</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low (mobile)</option>
            </select>
          </label>
          <label class="studio-label">
            Aspect ratio
            <select :value="settings.aspectRatio" class="input-field" @change="patch({ aspectRatio: ($event.target as HTMLSelectElement).value as VisualizerSettings['aspectRatio'] })">
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
          </label>
        </div>
      </section>
    </div>

    <div class="px-3 py-2 border-t border-white/5 text-[10px] text-gray-600 shrink-0">
      ← → switch presets · Space play/pause
    </div>
  </div>
</template>

<style scoped>
.studio-section-header {
  @apply w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-gray-400 hover:bg-white/5 transition-colors;
}
.studio-preset-btn {
  @apply text-left px-3 py-2 rounded-lg border border-white/10 text-gray-300 hover:border-white/20 transition-colors;
}
.studio-preset-btn--active {
  @apply border-accent bg-accent/15 text-white;
}
.studio-preset-btn--small {
  @apply py-1.5 text-xs;
}
.studio-label {
  @apply flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500;
}
.studio-color {
  @apply h-8 w-full rounded cursor-pointer bg-transparent border-0;
}
</style>
