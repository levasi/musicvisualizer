<script setup lang="ts">
import { HIT_LED_CHANNELS } from '~/utils/hitLedState'
import {
  SNARE_CENTER_MAX_HZ,
  SNARE_CENTER_MIN_HZ,
  SNARE_HALF_WIDTH_MAX_HZ,
  SNARE_HALF_WIDTH_MIN_HZ,
} from '~/utils/snareFrequency'
import { KICK_CENTER_MAX_HZ, KICK_CENTER_MIN_HZ } from '~/utils/kickFrequency'

const SENSITIVITY_STEP = 0.05

const props = defineProps<{
  getLedLevels: () => Record<string, number> | null | undefined
  sensitivity?: number
  kickSensitivity?: number
  kickFrequencyHz?: number
  kickBandHalfWidthHz?: number
  snareSensitivity?: number
  snareFrequencyHz?: number
  snareBandHalfWidthHz?: number
}>()

const emit = defineEmits<{
  'update:sensitivity': [value: number]
  'update:kickSensitivity': [value: number]
  'update:kickFrequencyHz': [value: number]
  'update:kickBandHalfWidthHz': [value: number]
  'update:snareSensitivity': [value: number]
  'update:snareFrequencyHz': [value: number]
  'update:snareBandHalfWidthHz': [value: number]
}>()

const levels = ref<Record<string, number>>({})

const CHANNELS_WITH_SLIDERS = new Set(['kick', 'snare'])

let rafId = 0

function tick() {
  const next = props.getLedLevels?.()
  if (next) levels.value = next
  rafId = requestAnimationFrame(tick)
}

function formatSensitivity(value: number) {
  return value.toFixed(2)
}

function rowAccentClass(channelId: string) {
  if (channelId === 'kick') return 'accent-[#ff2d95]'
  if (channelId === 'snare') return 'accent-[#4d9fff]'
  return 'accent-[#ff2d95]'
}

onMounted(() => {
  rafId = requestAnimationFrame(tick)
})

onUnmounted(() => {
  cancelAnimationFrame(rafId)
})
</script>

<template>
  <div class="hit-led-strip panel px-3 py-2.5">
    <header class="hit-led-header">
      <p class="text-[10px] uppercase tracking-widest text-gray-500 shrink-0">Hit LEDs</p>
      <label
        v-if="sensitivity !== undefined"
        class="hit-led-slider-row hit-led-slider-row--global"
        title="Hit detection sensitivity (hi-hat, bass, vocals, etc.)"
      >
        <span class="hit-led-slider-label">Detect</span>
        <input
          type="range"
          min="0.4"
          max="2.5"
          :step="SENSITIVITY_STEP"
          class="slider-track hit-led-slider-track accent-[#ff2d95]"
          :value="sensitivity"
          @input="emit('update:sensitivity', parseFloat(($event.target as HTMLInputElement).value))"
        >
        <span class="hit-led-slider-value">{{ formatSensitivity(sensitivity) }}</span>
      </label>
    </header>

    <ul class="hit-led-list">
      <li
        v-for="ch in HIT_LED_CHANNELS"
        :key="ch.id"
        class="hit-led-row"
        :class="{ 'hit-led-row--controls': CHANNELS_WITH_SLIDERS.has(ch.id) }"
      >
        <div class="hit-led-row__indicator">
          <div
            class="hit-led"
            :class="{ 'hit-led--on': (levels[ch.id] ?? 0) > 0.12 }"
            :style="{
              '--led-color': ch.color,
              '--led-glow': ch.glow,
              '--led-level': String(Math.min(1, levels[ch.id] ?? 0)),
            }"
          >
            <span class="hit-led-core" />
          </div>
          <span class="hit-led-name">{{ ch.label }}</span>
        </div>

        <div v-if="ch.id === 'kick'" class="hit-led-row__sliders">
          <label
            v-if="kickFrequencyHz !== undefined"
            class="hit-led-slider-row"
            title="Kick center frequency (Hz)"
          >
            <span class="hit-led-slider-label">Hz</span>
            <input
              type="range"
              :min="KICK_CENTER_MIN_HZ"
              :max="KICK_CENTER_MAX_HZ"
              step="1"
              class="slider-track hit-led-slider-track"
              :class="rowAccentClass('kick')"
              :value="kickFrequencyHz"
              @input="emit('update:kickFrequencyHz', parseInt(($event.target as HTMLInputElement).value, 10))"
            >
            <span class="hit-led-slider-value">{{ Math.round(kickFrequencyHz) }}</span>
          </label>

          <label
            v-if="kickBandHalfWidthHz !== undefined"
            class="hit-led-slider-row"
            title="Kick isolation band half-width (± Hz)"
          >
            <span class="hit-led-slider-label">± Hz</span>
            <input
              type="range"
              min="5"
              max="50"
              step="1"
              class="slider-track hit-led-slider-track"
              :class="rowAccentClass('kick')"
              :value="kickBandHalfWidthHz"
              @input="emit('update:kickBandHalfWidthHz', parseInt(($event.target as HTMLInputElement).value, 10))"
            >
            <span class="hit-led-slider-value">{{ Math.round(kickBandHalfWidthHz) }}</span>
          </label>

          <label
            v-if="kickSensitivity !== undefined"
            class="hit-led-slider-row"
            title="Kick hit detection sensitivity"
          >
            <span class="hit-led-slider-label">Kick</span>
            <input
              type="range"
              min="0.4"
              max="2.5"
              :step="SENSITIVITY_STEP"
              class="slider-track hit-led-slider-track"
              :class="rowAccentClass('kick')"
              :value="kickSensitivity"
              @input="emit('update:kickSensitivity', parseFloat(($event.target as HTMLInputElement).value))"
            >
            <span class="hit-led-slider-value">{{ formatSensitivity(kickSensitivity) }}</span>
          </label>
        </div>

        <div v-else-if="ch.id === 'snare'" class="hit-led-row__sliders">
          <label
            v-if="snareFrequencyHz !== undefined"
            class="hit-led-slider-row"
            title="Snare center frequency (Hz)"
          >
            <span class="hit-led-slider-label">Hz</span>
            <input
              type="range"
              :min="SNARE_CENTER_MIN_HZ"
              :max="SNARE_CENTER_MAX_HZ"
              step="1"
              class="slider-track hit-led-slider-track"
              :class="rowAccentClass('snare')"
              :value="snareFrequencyHz"
              @input="emit('update:snareFrequencyHz', parseInt(($event.target as HTMLInputElement).value, 10))"
            >
            <span class="hit-led-slider-value">{{ Math.round(snareFrequencyHz) }}</span>
          </label>

          <label
            v-if="snareBandHalfWidthHz !== undefined"
            class="hit-led-slider-row"
            title="Snare isolation band half-width (± Hz)"
          >
            <span class="hit-led-slider-label">± Hz</span>
            <input
              type="range"
              :min="SNARE_HALF_WIDTH_MIN_HZ"
              :max="SNARE_HALF_WIDTH_MAX_HZ"
              step="1"
              class="slider-track hit-led-slider-track"
              :class="rowAccentClass('snare')"
              :value="snareBandHalfWidthHz"
              @input="emit('update:snareBandHalfWidthHz', parseInt(($event.target as HTMLInputElement).value, 10))"
            >
            <span class="hit-led-slider-value">{{ Math.round(snareBandHalfWidthHz) }}</span>
          </label>

          <label
            v-if="snareSensitivity !== undefined"
            class="hit-led-slider-row"
            title="Snare hit detection sensitivity"
          >
            <span class="hit-led-slider-label">Snare</span>
            <input
              type="range"
              min="0.4"
              max="2.5"
              :step="SENSITIVITY_STEP"
              class="slider-track hit-led-slider-track"
              :class="rowAccentClass('snare')"
              :value="snareSensitivity"
              @input="emit('update:snareSensitivity', parseFloat(($event.target as HTMLInputElement).value))"
            >
            <span class="hit-led-slider-value">{{ formatSensitivity(snareSensitivity) }}</span>
          </label>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.hit-led-header {
  @apply flex items-center justify-between gap-3 mb-2 pb-2 border-b border-white/5;
}

.hit-led-slider-row {
  @apply flex items-center gap-2 min-w-0 flex-1;
}

.hit-led-slider-row--global {
  @apply max-w-none;
  min-width: min(100%, 280px);
}

.hit-led-slider-label {
  @apply text-[10px] text-gray-500 shrink-0 w-9 text-right tabular-nums;
}

.hit-led-slider-track {
  @apply flex-1 min-w-[8rem] h-2;
}

.hit-led-slider-value {
  @apply text-[10px] text-gray-400 tabular-nums shrink-0 w-9 text-right;
}

.hit-led-list {
  @apply flex flex-col gap-0.5 list-none m-0 p-0;
}

.hit-led-row {
  @apply grid items-center gap-x-3 gap-y-0;
  grid-template-columns: 5.5rem minmax(0, 1fr);
}

.hit-led-row--controls {
  @apply items-start py-0.5;
}

.hit-led-row__indicator {
  @apply flex items-center gap-2 py-1;
}

.hit-led-row__sliders {
  @apply flex flex-col gap-1.5 py-0.5 min-w-0;
}

.hit-led-name {
  @apply text-[10px] uppercase tracking-wider text-gray-500 min-w-[3.25rem];
}

.hit-led {
  @apply relative w-6 h-6 shrink-0 rounded-full border border-white/10 bg-[#0a0a0f];
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.6);
}

.hit-led-core {
  @apply absolute inset-[3px] rounded-full transition-[opacity,transform,box-shadow,background-color] duration-75;
  opacity: calc(0.2 + var(--led-level) * 0.8);
  transform: scale(calc(0.86 + var(--led-level) * 0.14));
  background: color-mix(in srgb, var(--led-color) calc(var(--led-level) * 70%), #1a1a22);
}

.hit-led--on .hit-led-core {
  background: var(--led-color);
  opacity: 1;
  box-shadow:
    0 0 calc(6px + var(--led-level) * 14px) var(--led-glow),
    0 0 calc(14px + var(--led-level) * 22px) color-mix(in srgb, var(--led-color) 40%, transparent),
    inset 0 0 8px rgba(255, 255, 255, 0.4);
}
</style>
