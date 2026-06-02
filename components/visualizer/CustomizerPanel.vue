<script setup lang="ts">
import { toColorInputValue } from '~/utils/colorInput'
import { PRESET_LIST, type VisualizerPreset, type VisualizerSettings } from '~/types/visualizer'

const props = defineProps<{
  settings: VisualizerSettings
  preset: VisualizerPreset
}>()

const emit = defineEmits<{
  'update:settings': [value: Partial<VisualizerSettings>]
  'update:preset': [value: VisualizerPreset]
}>()

const bgFileInput = ref<HTMLInputElement | null>(null)

function patch(partial: Partial<VisualizerSettings>) {
  emit('update:settings', partial)
}

function onBgImageSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  const url = URL.createObjectURL(file)
  patch({ backgroundImage: url })
}

function formatSensitivity(value: number) {
  return value.toFixed(1)
}

function formatSmoothing(value: number) {
  return value.toFixed(2)
}

function formatGlow(value: number) {
  return value.toFixed(1)
}

function formatParticleCount(value: number) {
  return String(Math.round(value))
}
</script>

<template>
  <div class="panel p-4 flex flex-col gap-5 overflow-y-auto max-h-full">
    <div>
      <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
        Visual Style
      </h3>
      <div class="grid grid-cols-1 gap-2">
        <button
          v-for="p in PRESET_LIST"
          :key="p.id"
          type="button"
          class="text-left px-3 py-2 rounded-lg border transition-colors"
          :class="preset === p.id
            ? 'border-accent bg-accent/15 text-white'
            : 'border-white/10 text-gray-400 hover:border-white/20 hover:text-gray-200'"
          @click="emit('update:preset', p.id)"
        >
          <span class="block text-sm font-medium">{{ p.label }}</span>
          <span class="block text-xs opacity-70">{{ p.description }}</span>
        </button>
      </div>
    </div>

    <div>
      <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
        Colors
      </h3>
      <div class="grid grid-cols-2 gap-3">
        <label class="flex flex-col gap-1 text-xs text-gray-400">
          Primary
          <input
            type="color"
            :value="toColorInputValue(settings.primaryColor, '#ff2d95')"
            class="h-9 w-full rounded cursor-pointer bg-transparent"
            @input="patch({ primaryColor: ($event.target as HTMLInputElement).value })"
          >
        </label>
        <label class="flex flex-col gap-1 text-xs text-gray-400">
          Secondary
          <input
            type="color"
            :value="toColorInputValue(settings.secondaryColor, '#4d9fff')"
            class="h-9 w-full rounded cursor-pointer bg-transparent"
            @input="patch({ secondaryColor: ($event.target as HTMLInputElement).value })"
          >
        </label>
        <label class="flex flex-col gap-1 text-xs text-gray-400 col-span-2">
          Background
          <input
            type="color"
            :value="toColorInputValue(settings.backgroundColor, '#050508')"
            class="h-9 w-full rounded cursor-pointer bg-transparent"
            @input="patch({ backgroundColor: ($event.target as HTMLInputElement).value })"
          >
        </label>
      </div>
      <button
        type="button"
        class="btn-ghost w-full mt-2 text-xs"
        @click="bgFileInput?.click()"
      >
        Upload background image
      </button>
      <input
        ref="bgFileInput"
        type="file"
        accept="image/*"
        class="hidden"
        @change="onBgImageSelect"
      >
    </div>

    <div>
      <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
        Audio Reactivity
      </h3>
      <label class="flex flex-col gap-1 text-xs text-gray-400 mb-3">
        Sensitivity
        <RangeWithTooltip
          :model-value="settings.sensitivity"
          :min="0.5"
          :max="3"
          :step="0.1"
          input-class="slider-track"
          :format="formatSensitivity"
          @update:model-value="patch({ sensitivity: $event })"
        />
      </label>
      <label class="flex flex-col gap-1 text-xs text-gray-400 mb-3">
        Smoothing
        <RangeWithTooltip
          :model-value="settings.smoothing"
          :min="0"
          :max="0.95"
          :step="0.05"
          input-class="slider-track"
          :format="formatSmoothing"
          @update:model-value="patch({ smoothing: $event })"
        />
      </label>
      <label class="flex flex-col gap-1 text-xs text-gray-400">
        Glow intensity
        <RangeWithTooltip
          :model-value="settings.glowIntensity"
          :min="0"
          :max="1"
          :step="0.05"
          input-class="slider-track"
          :format="formatGlow"
          @update:model-value="patch({ glowIntensity: $event })"
        />
      </label>
    </div>

    <div>
      <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
        Canvas
      </h3>
      <label class="flex flex-col gap-1 text-xs text-gray-400 mb-3">
        Particle count
        <RangeWithTooltip
          :model-value="settings.particleCount"
          :min="20"
          :max="300"
          :step="10"
          input-class="slider-track"
          :format="formatParticleCount"
          @update:model-value="patch({ particleCount: Math.round($event) })"
        />
      </label>
      <label class="flex flex-col gap-1 text-xs text-gray-400">
        Aspect ratio
        <select
          :value="settings.aspectRatio"
          class="input-field"
          @change="patch({ aspectRatio: ($event.target as HTMLSelectElement).value as VisualizerSettings['aspectRatio'] })"
        >
          <option value="16:9">16:9 Landscape</option>
          <option value="9:16">9:16 Portrait</option>
          <option value="1:1">1:1 Square</option>
        </select>
      </label>
    </div>
  </div>
</template>
