<script setup lang="ts">
import type { LayerAudioDrive, LayerType, VisualizerLayer } from '~/types/layers'
import { LAYER_AUDIO_DRIVE_LABELS, LAYER_AUDIO_DRIVES_BY_TYPE } from '~/types/layers'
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
}>()

const emit = defineEmits<{
  patch: [paramModulations: LayerParamModulations]
}>()

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)

const drives = computed(() => LAYER_AUDIO_DRIVES_BY_TYPE[props.layerType])
const resolved = computed(() => resolveParamModulation(props.layer, props.paramKey))
const isActive = computed(() => !paramModulationIsDefault(resolved.value))

function emitMod(patch: Partial<LayerParamModulation>) {
  emit('patch', updateParamModulation(props.layer, props.paramKey, patch))
}

function toggleDrive(drive: LayerAudioDrive) {
  const audio = resolved.value.audio!
  const list = [...audio.drives]
  const idx = list.indexOf(drive)
  if (idx >= 0) list.splice(idx, 1)
  else list.push(drive)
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

function openPopover() {
  open.value = true
}

function closePopover() {
  open.value = false
}

function onDocClick(e: MouseEvent) {
  if (!open.value || !rootRef.value) return
  if (!rootRef.value.contains(e.target as Node)) closePopover()
}

onMounted(() => document.addEventListener('click', onDocClick))
onUnmounted(() => document.removeEventListener('click', onDocClick))
</script>

<template>
  <div ref="rootRef" class="relative shrink-0">
    <button
      type="button"
      class="layer-mod-settings"
      :class="{ 'layer-mod-settings--on': isActive || open }"
      :title="`Animation: ${LAYER_PARAM_LABELS[paramKey]}`"
      :aria-expanded="open"
      @click.stop="openPopover"
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-3.5 h-3.5" aria-hidden="true">
        <path fill-rule="evenodd" d="M7.84 1.804A1 1 0 0 1 8.82 1h2.36a1 1 0 0 1 .98.804l.331 1.652a6.993 6.993 0 0 1 1.929 1.115l1.598-.54a1 1 0 0 1 1.186.447l1.18 2.042a1 1 0 0 1-.033 1.132l-1.254 1.254a6.993 6.993 0 0 1 0 2.771l1.254 1.254a1 1 0 0 1 .033 1.132l-1.18 2.042a1 1 0 0 1-1.186.447l-1.598-.54a6.993 6.993 0 0 1-1.929 1.115l-.331 1.652a1 1 0 0 1-.98.804H8.82a1 1 0 0 1-.98-.804l-.331-1.652a6.993 6.993 0 0 1-1.929-1.115l-1.598.54a1 1 0 0 1-1.186-.447l-1.18-2.042a1 1 0 0 1 .033-1.132l1.254-1.254a6.993 6.993 0 0 1 0-2.771L2.818 5.68a1 1 0 0 1-.033-1.132l1.18-2.042a1 1 0 0 1 1.186-.447l1.598.54A6.993 6.993 0 0 1 7.84 1.804ZM10 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" clip-rule="evenodd" />
      </svg>
    </button>

    <div
      v-if="open"
      class="layer-mod-popover"
      @click.stop
    >
      <header class="layer-mod-popover-header">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[10px] uppercase tracking-widest text-gray-400">
            {{ LAYER_PARAM_LABELS[paramKey] }}
          </p>
          <div class="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              class="layer-field-reset"
              title="Reset animation"
              :disabled="!isActive"
              @click.stop="resetModulation"
            >
              ↺
            </button>
            <button
              type="button"
              class="layer-field-reset"
              title="Close"
              aria-label="Close"
              @click.stop="closePopover"
            >
              ×
            </button>
          </div>
        </div>
      </header>

      <div class="layer-mod-popover-body">
      <section class="space-y-2 border-b border-white/5 pb-3 mb-3">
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
        <div class="flex flex-wrap gap-1">
          <button
            v-for="drive in drives"
            :key="drive"
            type="button"
            class="layer-anim-chip"
            :class="{ 'layer-anim-chip--on': resolved.audio!.drives.includes(drive) }"
            @click="toggleDrive(drive)"
          >
            {{ LAYER_AUDIO_DRIVE_LABELS[drive] }}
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

      <section class="space-y-2">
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

        <div class="grid grid-cols-2 gap-2">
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
        </div>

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

        <div class="flex flex-wrap gap-3">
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
  </div>
</template>

<style scoped>
.layer-mod-settings {
  @apply w-6 h-6 flex items-center justify-center rounded text-gray-500
    hover:text-white hover:bg-white/10 transition-colors;
}
.layer-mod-settings--on {
  @apply text-[#ff9ed4] bg-[#ff2d95]/15;
}
.layer-mod-popover {
  @apply absolute right-0 top-full z-40 mt-1 flex w-[min(100vw-2rem,280px)] flex-col overflow-hidden rounded-lg border border-white/10
    bg-[#14141a] shadow-xl max-h-[min(70vh,420px)];
}
.layer-mod-popover-header {
  @apply shrink-0 border-b border-white/10 bg-[#14141a] px-3 py-2.5;
}
.layer-mod-popover-body {
  @apply min-h-0 flex-1 overflow-y-auto px-3 py-3;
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
