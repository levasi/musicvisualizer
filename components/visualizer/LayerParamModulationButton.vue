<script setup lang="ts">
import type { LayerType, VisualizerLayer } from '~/types/layers'
import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import {
  DEFAULT_PARAM_AUDIO,
  DEFAULT_PARAM_TIMELINE,
  LAYER_EASING_LABELS,
  LAYER_EASING_OPTIONS,
  LAYER_PARAM_LABELS,
  type LayerEasingId,
  type LayerParamKey,
  type LayerParamModulation,
  type LayerParamModulations,
} from '~/types/layerParamModulation'
import {
  paramModulationIsDefault,
  resolveParamModulation,
  updateParamModulation,
} from '~/utils/layerParamModulation'

const props = defineProps<{
  layer: VisualizerLayer
  layerType: LayerType
  paramKey: LayerParamKey
  frequencyBands: SpectrumFrequencyBand[]
}>()

const emit = defineEmits<{
  patch: [paramModulations: LayerParamModulations]
}>()

const expanded = ref(false)

const resolved = computed(() => resolveParamModulation(props.layer, props.paramKey))
const isActive = computed(() => !paramModulationIsDefault(resolved.value))

function emitMod(patch: Partial<LayerParamModulation>) {
  emit('patch', updateParamModulation(props.layer, props.paramKey, patch))
}

function toggleBand(bandId: string) {
  const audio = resolved.value.audio!
  const list = [...audio.drives]
  const idx = list.indexOf(bandId)
  if (idx >= 0) list.splice(idx, 1)
  else list.push(bandId)
  emitMod({
    audio: {
      ...audio,
      enabled: list.length > 0 ? true : audio.enabled,
      drives: list,
    },
  })
}

function setAudioEnabled(enabled: boolean) {
  emitMod({ audio: { ...resolved.value.audio!, enabled } })
}

function setTimelineEnabled(enabled: boolean) {
  emitMod({ timeline: { ...resolved.value.timeline!, enabled } })
}

function setAudioEasing(easing: LayerEasingId) {
  const audio = resolved.value.audio!
  emitMod({
    audio: {
      ...audio,
      easing,
      bezier: easing === 'customBezier'
        ? audio.bezier ?? DEFAULT_PARAM_AUDIO.bezier
        : undefined,
    },
  })
}

function setTimelineEasing(easing: LayerEasingId) {
  const timeline = resolved.value.timeline!
  emitMod({
    timeline: {
      ...timeline,
      easing,
      bezier: easing === 'customBezier'
        ? timeline.bezier ?? DEFAULT_PARAM_TIMELINE.bezier
        : undefined,
    },
  })
}

function resetModulation() {
  emitMod({
    audio: { ...DEFAULT_PARAM_AUDIO, drives: [] },
    timeline: { ...DEFAULT_PARAM_TIMELINE },
  })
}

function parseBezier(input: string): [number, number, number, number] | undefined {
  const parts = input.split(/[\s,]+/).map(Number).filter(n => !Number.isNaN(n))
  if (parts.length !== 4) return undefined
  return [parts[0], parts[1], parts[2], parts[3]]
}

function bezierString(bezier?: [number, number, number, number]) {
  return bezier?.join(', ') ?? '0, 0, 0.58, 1'
}

function toggleExpanded() {
  expanded.value = !expanded.value
}
</script>

<template>
  <div class="layer-mod-accordion">
    <div
      class="layer-mod-accordion-toggle"
      :class="{ 'layer-mod-accordion-toggle--open': expanded, 'layer-mod-accordion-toggle--active': isActive }"
    >
      <button
        type="button"
        class="layer-mod-accordion-toggle-main"
        :aria-expanded="expanded"
        @click="toggleExpanded"
      >
        <svg
          class="layer-mod-chevron shrink-0 w-3 h-3 text-gray-500"
          :class="{ 'layer-mod-chevron--open': expanded }"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path fill-rule="evenodd" d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.168 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z" clip-rule="evenodd" />
        </svg>
        <span class="text-[10px] uppercase tracking-wider text-gray-500 truncate">
          {{ LAYER_PARAM_LABELS[paramKey] }} animation
        </span>
        <span
          v-if="isActive"
          class="shrink-0 w-1.5 h-1.5 rounded-full bg-[#ff2d95]"
          aria-hidden="true"
        />
      </button>
      <button
        type="button"
        class="layer-field-reset"
        title="Reset animation"
        :disabled="!isActive"
        @click.stop="resetModulation"
      >
        ↺
      </button>
    </div>

    <div
      v-show="expanded"
      class="layer-mod-accordion-body"
    >
      <section class="layer-mod-section">
        <label class="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            class="accent-[#ff2d95] w-3.5 h-3.5"
            :checked="resolved.audio!.enabled"
            @change="setAudioEnabled(($event.target as HTMLInputElement).checked)"
          />
          React to audio
        </label>

        <p class="text-[10px] text-gray-600">Audio triggers</p>
        <p
          v-if="frequencyBands.length === 0"
          class="text-[10px] text-gray-500 leading-snug"
        >
          Add bands on the frequency spectrum graph first.
        </p>
        <div v-else class="flex flex-wrap gap-1">
          <button
            v-for="band in frequencyBands"
            :key="band.id"
            type="button"
            class="layer-anim-chip"
            :class="{ 'layer-anim-chip--on': resolved.audio!.drives.includes(band.id) }"
            @click="toggleBand(band.id)"
          >
            {{ band.name }}
          </button>
        </div>

        <label class="studio-label !gap-0.5">
          <span>Change amount</span>
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            class="w-full accent-[#ff2d95]"
            :value="resolved.audio!.amount"
            @input="emitMod({ audio: { ...resolved.audio!, amount: Number(($event.target as HTMLInputElement).value) } })"
          />
        </label>

        <label class="studio-label !gap-0.5">
          <span>Frequency</span>
          <input
            type="range"
            min="0.1"
            max="8"
            step="0.1"
            class="w-full accent-[#ff2d95]"
            :value="resolved.audio!.frequency"
            @input="emitMod({ audio: { ...resolved.audio!, frequency: Number(($event.target as HTMLInputElement).value) } })"
          />
        </label>

        <label class="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            class="accent-[#ff2d95] w-3.5 h-3.5"
            :checked="resolved.audio!.reverse"
            @change="emitMod({ audio: { ...resolved.audio!, reverse: ($event.target as HTMLInputElement).checked } })"
          />
          Reverse (up and down)
        </label>

        <div class="space-y-1">
          <p class="text-[10px] text-gray-600">Easing curve</p>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="easing in LAYER_EASING_OPTIONS"
              :key="`audio-ease-${easing}`"
              type="button"
              class="layer-anim-chip"
              :class="{ 'layer-anim-chip--on': resolved.audio!.easing === easing }"
              @click="setAudioEasing(easing)"
            >
              {{ LAYER_EASING_LABELS[easing] }}
            </button>
          </div>
        </div>

        <label
          v-if="resolved.audio!.easing === 'customBezier'"
          class="studio-label !gap-0.5"
        >
          <span>Bezier (x1, y1, x2, y2)</span>
          <input
            type="text"
            class="input-field font-mono text-xs normal-case tracking-normal"
            :value="bezierString(resolved.audio!.bezier)"
            placeholder="0, 0, 0.58, 1"
            @input="emitMod({
              audio: {
                ...resolved.audio!,
                easing: 'customBezier',
                bezier: parseBezier(($event.target as HTMLInputElement).value) ?? resolved.audio!.bezier,
              },
            })"
          />
        </label>
      </section>

      <section class="layer-mod-section">
        <label class="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            class="accent-[#ff2d95] w-3.5 h-3.5"
            :checked="resolved.timeline!.enabled"
            @change="setTimelineEnabled(($event.target as HTMLInputElement).checked)"
          />
          Timed animation (no audio)
        </label>
        <p class="text-[10px] text-gray-600 leading-snug">
          Loops over time — useful for motion without music or alongside audio.
        </p>

        <label class="studio-label !gap-0.5">
          <span>Change amount</span>
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            class="w-full accent-[#ff2d95]"
            :value="resolved.timeline!.amount"
            @input="emitMod({ timeline: { ...resolved.timeline!, amount: Number(($event.target as HTMLInputElement).value) } })"
          />
        </label>

        <label class="studio-label !gap-0.5">
          <span>Frequency</span>
          <input
            type="range"
            min="0.1"
            max="8"
            step="0.1"
            class="w-full accent-[#ff2d95]"
            :value="resolved.timeline!.frequency"
            @input="emitMod({ timeline: { ...resolved.timeline!, frequency: Number(($event.target as HTMLInputElement).value) } })"
          />
        </label>

        <label class="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            class="accent-[#ff2d95] w-3.5 h-3.5"
            :checked="resolved.timeline!.reverse"
            @change="emitMod({ timeline: { ...resolved.timeline!, reverse: ($event.target as HTMLInputElement).checked } })"
          />
          Reverse (up and down)
        </label>

        <label class="studio-label !gap-0.5">
          <span>Duration (s)</span>
          <input
            type="number"
            min="0.1"
            max="60"
            step="0.1"
            class="input-field normal-case tracking-normal text-xs"
            :value="resolved.timeline!.duration"
            @input="emitMod({ timeline: { ...resolved.timeline!, duration: Math.max(0.1, Number(($event.target as HTMLInputElement).value)) } })"
          />
        </label>

        <label class="studio-label !gap-0.5">
          <span>Delay (s)</span>
          <input
            type="number"
            min="0"
            max="60"
            step="0.1"
            class="input-field normal-case tracking-normal text-xs"
            :value="resolved.timeline!.delay"
            @input="emitMod({ timeline: { ...resolved.timeline!, delay: Math.max(0, Number(($event.target as HTMLInputElement).value)) } })"
          />
        </label>

        <div class="space-y-1">
          <p class="text-[10px] text-gray-600">Easing curve</p>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="easing in LAYER_EASING_OPTIONS"
              :key="`timeline-ease-${easing}`"
              type="button"
              class="layer-anim-chip"
              :class="{ 'layer-anim-chip--on': resolved.timeline!.easing === easing }"
              @click="setTimelineEasing(easing)"
            >
              {{ LAYER_EASING_LABELS[easing] }}
            </button>
          </div>
        </div>

        <label
          v-if="resolved.timeline!.easing === 'customBezier'"
          class="studio-label !gap-0.5"
        >
          <span>Bezier (x1, y1, x2, y2)</span>
          <input
            type="text"
            class="input-field font-mono text-xs normal-case tracking-normal"
            :value="bezierString(resolved.timeline!.bezier)"
            placeholder="0.42, 0, 0.58, 1"
            @input="emitMod({
              timeline: {
                ...resolved.timeline!,
                easing: 'customBezier',
                bezier: parseBezier(($event.target as HTMLInputElement).value) ?? resolved.timeline!.bezier,
              },
            })"
          />
        </label>

        <div class="flex flex-col gap-2">
          <label class="flex items-center gap-1.5 text-[10px] text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              class="accent-[#ff2d95] w-3 h-3"
              :checked="resolved.timeline!.loop"
              @change="emitMod({ timeline: { ...resolved.timeline!, loop: ($event.target as HTMLInputElement).checked } })"
            />
            Loop
          </label>
          <label class="flex items-center gap-1.5 text-[10px] text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              class="accent-[#ff2d95] w-3 h-3"
              :checked="resolved.timeline!.alternate"
              @change="emitMod({ timeline: { ...resolved.timeline!, alternate: ($event.target as HTMLInputElement).checked } })"
            />
            Alternate
          </label>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.layer-mod-accordion {
  @apply w-full;
}
.layer-mod-accordion-toggle {
  @apply w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md border border-white/5
    bg-white/[0.02] transition-colors;
}
.layer-mod-accordion-toggle-main {
  @apply flex-1 flex items-center gap-1.5 min-w-0 px-1 py-0.5 rounded text-left
    hover:bg-white/5 transition-colors;
}
.layer-mod-accordion-toggle--open {
  @apply rounded-b-none border-b-0 bg-white/[0.04];
}
.layer-mod-accordion-toggle--active {
  @apply border-[#ff2d95]/25;
}
.layer-mod-chevron {
  @apply transition-transform duration-150;
}
.layer-mod-chevron--open {
  @apply rotate-90;
}
.layer-mod-accordion-body {
  @apply px-2 py-3 space-y-3 rounded-b-md border border-t-0 border-white/10 bg-[#0e0e14];
}
.layer-mod-section {
  @apply flex flex-col gap-2;
}
.layer-mod-section + .layer-mod-section {
  @apply pt-3 border-t border-white/5;
}
.layer-anim-chip {
  @apply px-2 py-0.5 rounded text-[10px] text-gray-500 border border-white/10 bg-white/5
    hover:text-gray-200 hover:border-white/20 transition-colors;
}
.layer-anim-chip--on {
  @apply text-[#ff9ed4] border-[#ff2d95]/40 bg-[#ff2d95]/15;
}
.studio-label {
  @apply flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500;
}
.layer-field-reset {
  @apply shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none;
}
</style>
