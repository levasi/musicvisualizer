<script setup lang="ts">
import { toColorInputValue } from '~/utils/colorInput'
import type { VisualizerSettings } from '~/types/visualizer'
import {
  createImageLayer,
  createTextLayer,
  IMAGE_FIT_LABELS,
  IMAGE_LAYER_DEFAULTS,
  imageLayerFit,
  LAYER_TYPE_LABELS,
  TEXT_LAYER_DEFAULTS,
  type ImageFitMode,
  type ImageLayer,
  type TextAlign,
  type TextLayer,
  type VisualizerLayer,
} from '~/types/layers'
import { insertLayerAfter, moveLayer, removeLayer, updateLayer } from '~/utils/layers'
import { registerImageBlobSource } from '~/utils/layerImageBlobStore'
import type { LayerAudioAnimation } from '~/types/layers'
import type { LayerParamModulations } from '~/types/layerParamModulation'
import {
  layerParamModulationsAtDefaults,
  resetLayerParamModulations,
} from '~/utils/layerParamModulation'

const EMPTY_LAYER_AUDIO_ANIMATION: LayerAudioAnimation = {
  scale: [],
  position: [],
  rotation: [],
  opacity: [],
}

const props = defineProps<{
  settings: VisualizerSettings
}>()

const emit = defineEmits<{
  'update:settings': [value: Partial<VisualizerSettings>]
  'layer-image': [payload: { layerId: string; url: string }]
}>()

const imageInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const uploadTargetLayerId = ref<string | null>(null)
const expandedLayers = ref<Record<string, boolean>>({})
const openAddMenuAfterIndex = ref<number | null>(null)

const layers = computed(() => props.settings.layers ?? [])
const frequencyBands = computed(() => props.settings.frequencyBands ?? [])
const selectedId = computed(() => props.settings.selectedLayerId)

function patch(partial: Partial<VisualizerSettings>) {
  emit('update:settings', partial)
}

function setLayers(next: VisualizerLayer[], selected?: string | null) {
  patch({
    layers: next,
    selectedLayerId: selected ?? props.settings.selectedLayerId,
  })
}

function isExpanded(layerId: string) {
  return expandedLayers.value[layerId] === true
}

function setExpanded(layerId: string, open: boolean) {
  expandedLayers.value = { ...expandedLayers.value, [layerId]: open }
}

function toggleAccordion(layerId: string) {
  setExpanded(layerId, !isExpanded(layerId))
  patch({ selectedLayerId: layerId })
}

function selectLayer(id: string) {
  patch({ selectedLayerId: id })
  if (!isExpanded(id)) setExpanded(id, true)
}

function patchLayer(layerId: string, partial: Partial<VisualizerLayer>) {
  setLayers(updateLayer(layers.value, layerId, partial) as VisualizerLayer[])
}

function patchLayerModulations(layerId: string, paramModulations: LayerParamModulations) {
  patchLayer(layerId, {
    paramModulations,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

function applyImageToLayer(layerId: string, file: File) {
  const url = URL.createObjectURL(file)
  registerImageBlobSource(url, file)
  const existing = layers.value.find(l => l.id === layerId)
  const imagePatch: Partial<ImageLayer> = { imageUrl: url }
  if (existing?.type === 'image' && !layerHasContent(existing)) {
    imagePatch.name = file.name.replace(/\.[^.]+$/, '') || existing.name
    imagePatch.fit = IMAGE_LAYER_DEFAULTS.fit
    imagePatch.scale = IMAGE_LAYER_DEFAULTS.scale
  }
  const next = updateLayer(layers.value, layerId, imagePatch) as VisualizerLayer[]
  setLayers(next, layerId)
  emit('layer-image', { layerId, url })
}

function closeAddMenu() {
  openAddMenuAfterIndex.value = null
}

function toggleAddMenu(afterIndex: number, e: Event) {
  e.stopPropagation()
  openAddMenuAfterIndex.value = openAddMenuAfterIndex.value === afterIndex ? null : afterIndex
}

function insertImageLayerAfter(afterIndex: number) {
  const layer = createImageLayer({
    name: `Image ${layers.value.length + 1}`,
  })
  setLayers(insertLayerAfter(layers.value, afterIndex, layer), layer.id)
  setExpanded(layer.id, true)
  closeAddMenu()
}

function insertTextLayerAfter(afterIndex: number) {
  const layer = createTextLayer({
    name: `Text ${layers.value.length + 1}`,
  })
  setLayers(insertLayerAfter(layers.value, afterIndex, layer), layer.id)
  setExpanded(layer.id, true)
  closeAddMenu()
}

function triggerUpload(layerId: string) {
  uploadTargetLayerId.value = layerId
  imageInput.value?.click()
}

function onImageSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  ;(e.target as HTMLInputElement).value = ''
  const layerId = uploadTargetLayerId.value
  if (!file || !layerId) return
  applyImageToLayer(layerId, file)
  uploadTargetLayerId.value = null
}

function onDrop(e: DragEvent, layerId?: string) {
  e.preventDefault()
  isDragging.value = false
  const file = e.dataTransfer?.files?.[0]
  if (!file || !file.type.startsWith('image/')) return

  const targetId = layerId ?? uploadTargetLayerId.value ?? selectedId.value
  if (!targetId) return

  selectLayer(targetId)
  applyImageToLayer(targetId, file)
}

function toggleVisibility(layer: VisualizerLayer, e: Event) {
  e.stopPropagation()
  setLayers(updateLayer(layers.value, layer.id, { visible: !layer.visible }))
}

function deleteLayer(id: string) {
  const next = removeLayer(layers.value, id)
  const nextExpanded = { ...expandedLayers.value }
  delete nextExpanded[id]
  expandedLayers.value = nextExpanded
  const nextSelected = next.length
    ? (selectedId.value === id ? next[next.length - 1]!.id : selectedId.value)
    : null
  patch({ layers: next, selectedLayerId: nextSelected })
}

function reorder(id: string, direction: 'up' | 'down', e: Event) {
  e.stopPropagation()
  setLayers(moveLayer(layers.value, id, direction))
}

function layerLabel(layer: VisualizerLayer) {
  return LAYER_TYPE_LABELS[layer.type] ?? layer.type
}

function layerHasContent(layer: VisualizerLayer) {
  if (layer.type === 'image') return !!(layer as ImageLayer).imageUrl
  if (layer.type === 'text') return !!(layer as TextLayer).text.trim()
  return false
}

function asImage(layer: VisualizerLayer): ImageLayer {
  return layer as ImageLayer
}

function asText(layer: VisualizerLayer): TextLayer {
  return layer as TextLayer
}

function isLayerAtDefaults(layer: VisualizerLayer) {
  if (layer.type === 'image') {
    const img = asImage(layer)
    return (
      layer.visible === IMAGE_LAYER_DEFAULTS.visible
      && layer.opacity === IMAGE_LAYER_DEFAULTS.opacity
      && imageLayerFit(img) === IMAGE_LAYER_DEFAULTS.fit
      && img.scale === IMAGE_LAYER_DEFAULTS.scale
      && img.offsetX === IMAGE_LAYER_DEFAULTS.offsetX
      && img.offsetY === IMAGE_LAYER_DEFAULTS.offsetY
      && img.rotation === IMAGE_LAYER_DEFAULTS.rotation
      && img.flipH === IMAGE_LAYER_DEFAULTS.flipH
      && img.flipV === IMAGE_LAYER_DEFAULTS.flipV
      && img.tint === IMAGE_LAYER_DEFAULTS.tint
      && layerParamModulationsAtDefaults(layer)
    )
  }
  if (layer.type === 'text') {
    const text = asText(layer)
    return (
      layer.visible === TEXT_LAYER_DEFAULTS.visible
      && layer.opacity === TEXT_LAYER_DEFAULTS.opacity
      && text.text === TEXT_LAYER_DEFAULTS.text
      && text.color === TEXT_LAYER_DEFAULTS.color
      && text.fontSize === TEXT_LAYER_DEFAULTS.fontSize
      && text.fontFamily === TEXT_LAYER_DEFAULTS.fontFamily
      && text.fontWeight === TEXT_LAYER_DEFAULTS.fontWeight
      && text.textAlign === TEXT_LAYER_DEFAULTS.textAlign
      && text.scale === TEXT_LAYER_DEFAULTS.scale
      && text.offsetX === TEXT_LAYER_DEFAULTS.offsetX
      && text.offsetY === TEXT_LAYER_DEFAULTS.offsetY
      && text.rotation === TEXT_LAYER_DEFAULTS.rotation
      && layerParamModulationsAtDefaults(layer)
    )
  }
  return true
}

function clearAllLayerSettings(layer: VisualizerLayer, e: Event) {
  e.stopPropagation()
  if (layer.type === 'image') {
    patchLayer(layer.id, {
      visible: IMAGE_LAYER_DEFAULTS.visible,
      opacity: IMAGE_LAYER_DEFAULTS.opacity,
      fit: IMAGE_LAYER_DEFAULTS.fit,
      scale: IMAGE_LAYER_DEFAULTS.scale,
      offsetX: IMAGE_LAYER_DEFAULTS.offsetX,
      offsetY: IMAGE_LAYER_DEFAULTS.offsetY,
      rotation: IMAGE_LAYER_DEFAULTS.rotation,
      flipH: IMAGE_LAYER_DEFAULTS.flipH,
      flipV: IMAGE_LAYER_DEFAULTS.flipV,
      tint: IMAGE_LAYER_DEFAULTS.tint,
      paramModulations: resetLayerParamModulations(layer),
      audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
    })
    return
  }
  if (layer.type === 'text') {
    patchLayer(layer.id, {
      visible: TEXT_LAYER_DEFAULTS.visible,
      opacity: TEXT_LAYER_DEFAULTS.opacity,
      text: TEXT_LAYER_DEFAULTS.text,
      color: TEXT_LAYER_DEFAULTS.color,
      fontSize: TEXT_LAYER_DEFAULTS.fontSize,
      fontFamily: TEXT_LAYER_DEFAULTS.fontFamily,
      fontWeight: TEXT_LAYER_DEFAULTS.fontWeight,
      textAlign: TEXT_LAYER_DEFAULTS.textAlign,
      scale: TEXT_LAYER_DEFAULTS.scale,
      offsetX: TEXT_LAYER_DEFAULTS.offsetX,
      offsetY: TEXT_LAYER_DEFAULTS.offsetY,
      rotation: TEXT_LAYER_DEFAULTS.rotation,
      paramModulations: resetLayerParamModulations(layer),
      audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
    })
  }
}

watch(
  () => props.settings.selectedLayerId,
  (id) => {
    if (id) setExpanded(id, true)
  },
)

watch(
  layers,
  (list) => {
    if (list.length === 0) {
      const layer = createImageLayer()
      setLayers([layer], layer.id)
      setExpanded(layer.id, true)
      return
    }

    const ids = new Set(list.map(l => l.id))
    const next: Record<string, boolean> = {}
    for (const [id, open] of Object.entries(expandedLayers.value)) {
      if (ids.has(id)) next[id] = open
    }
    if (list.length === 1 && list[0]) next[list[0].id] = true
    expandedLayers.value = next
  },
  { immediate: true },
)
</script>

<template>
  <div class="studio-panel flex flex-col bg-[#0c0c10] border border-white/5 rounded-xl">
    <div class="px-4 py-3 border-b border-white/5 shrink-0">
      <h2 class="text-sm font-semibold tracking-wide text-white">Layers</h2>
      <p class="text-[10px] text-gray-500 uppercase tracking-widest mt-0.5">Images and text on the canvas</p>
    </div>

    <input
      ref="imageInput"
      type="file"
      accept="image/*"
      class="hidden"
      @change="onImageSelect"
    />

    <div class="overflow-visible divide-y divide-white/5">
      <template v-for="(layer, index) in layers" :key="layer.id">
        <section
          class="layer-accordion"
          :class="selectedId === layer.id ? 'layer-accordion--active' : ''"
        >
          <div
            role="button"
            tabindex="0"
            class="studio-section-header layer-accordion-header"
            @click="toggleAccordion(layer.id)"
            @keydown.enter.prevent="toggleAccordion(layer.id)"
            @keydown.space.prevent="toggleAccordion(layer.id)"
          >
            <span class="flex items-center gap-2 min-w-0 flex-1 normal-case tracking-normal">
              <button
                type="button"
                class="text-gray-400 hover:text-white p-0.5 shrink-0"
                :title="layer.visible ? 'Hide layer' : 'Show layer'"
                @click="toggleVisibility(layer, $event)"
              >
                <span v-if="layer.visible" class="text-xs">👁</span>
                <span v-else class="text-xs opacity-40">👁‍🗨</span>
              </button>
              <span
                v-if="layer.type === 'image' && asImage(layer).imageUrl"
                class="w-7 h-7 rounded overflow-hidden shrink-0 border border-white/10 bg-black/40"
              >
                <img
                  :src="asImage(layer).imageUrl!"
                  alt=""
                  class="w-full h-full object-cover"
                />
              </span>
              <span
                v-else-if="layer.type === 'text'"
                class="w-7 h-7 rounded shrink-0 border border-white/10 bg-black/40 flex items-center justify-center text-[10px] font-semibold text-gray-300"
              >
                Aa
              </span>
              <span
                v-else
                class="w-7 h-7 rounded shrink-0 border border-dashed border-white/15 flex items-center justify-center text-[10px] text-gray-600"
              >
                ?
              </span>
              <span class="min-w-0 text-left flex-1">
                <input
                  type="text"
                  class="layer-accordion-name-input"
                  :value="layer.name"
                  :title="layer.name"
                  @click.stop
                  @keydown.space.stop
                  @input="patchLayer(layer.id, { name: ($event.target as HTMLInputElement).value })"
                />
                <span class="block text-[10px] text-gray-500 normal-case tracking-normal">
                  {{ layerHasContent(layer) ? layerLabel(layer) : (layer.type === 'text' ? 'Empty text' : 'No image') }}
                </span>
              </span>
            </span>
            <span class="flex items-center gap-2 shrink-0">
              <button
                type="button"
                class="layer-field-reset"
                title="Clear all settings"
                :disabled="isLayerAtDefaults(layer)"
                @click="clearAllLayerSettings(layer, $event)"
              >
                ×
              </button>
              <span class="flex flex-col gap-0.5" @click.stop>
                <button
                  type="button"
                  class="text-[10px] text-gray-500 hover:text-white px-1 disabled:opacity-30"
                  :disabled="index === 0"
                  @click="reorder(layer.id, 'up', $event)"
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="text-[10px] text-gray-500 hover:text-white px-1 disabled:opacity-30"
                  :disabled="index === layers.length - 1"
                  @click="reorder(layer.id, 'down', $event)"
                >
                  ↓
                </button>
              </span>
              <span class="text-gray-500">{{ isExpanded(layer.id) ? '−' : '+' }}</span>
            </span>
          </div>

          <div
            v-show="isExpanded(layer.id) && layer.type === 'image'"
            class="layer-accordion-body p-3 space-y-3 border-t border-white/5"
            @dragover.prevent="isDragging = true"
            @dragleave.prevent="isDragging = false"
            @drop="onDrop($event, layer.id)"
          >
            <div>
              <p class="studio-label mb-1.5">Image</p>
              <div
                class="rounded-lg border border-dashed transition-colors overflow-hidden"
                :class="isDragging ? 'border-accent/50 bg-accent/5' : 'border-white/15 bg-white/[0.02]'"
              >
                <div v-if="asImage(layer).imageUrl" class="relative max-h-36 bg-black/50">
                  <img
                    :src="asImage(layer).imageUrl!"
                    alt="Layer preview"
                    class="w-full max-h-36 object-contain"
                  />
                </div>
                <div v-else class="flex flex-col items-center justify-center gap-2 p-4 min-h-[5rem]">
                  <p class="text-sm text-gray-400 text-center">Upload an image to show it on the canvas</p>
                </div>
                <div class="p-2 border-t border-white/10 flex gap-2">
                  <button
                    type="button"
                    class="btn-primary flex-1 text-sm"
                    @click="triggerUpload(layer.id)"
                  >
                    {{ asImage(layer).imageUrl ? 'Replace image' : 'Upload image' }}
                  </button>
                  <button
                    v-if="asImage(layer).imageUrl"
                    type="button"
                    class="btn-ghost text-sm px-3"
                    @click="patchLayer(layer.id, { imageUrl: null })"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>

            <template v-if="asImage(layer).imageUrl">
              <label class="studio-label">
                <span class="layer-field-head">
                  <span>Fit</span>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="imageLayerFit(asImage(layer)) === IMAGE_LAYER_DEFAULTS.fit"
                    @click="patchLayer(layer.id, { fit: IMAGE_LAYER_DEFAULTS.fit })"
                  >
                    ×
                  </button>
                </span>
                <select
                  class="input-field normal-case tracking-normal"
                  :value="imageLayerFit(asImage(layer))"
                  @change="patchLayer(layer.id, { fit: ($event.target as HTMLSelectElement).value as ImageFitMode })"
                >
                  <option
                    v-for="(label, mode) in IMAGE_FIT_LABELS"
                    :key="mode"
                    :value="mode"
                  >
                    {{ label }}
                  </option>
                </select>
              </label>
              <p class="text-[10px] text-gray-500 -mt-2">
                {{
                  imageLayerFit(asImage(layer)) === 'cover'
                    ? 'Fills the preview edge to edge (may crop edges)'
                    : 'Shows the full image with correct aspect ratio'
                }}
              </p>

              <div class="layer-param-stack">
                <label class="studio-label">
                  <span class="layer-field-head">
                    <span>{{ imageLayerFit(asImage(layer)) === 'cover' ? 'Zoom' : 'Scale' }}</span>
                    <button
                      type="button"
                      class="layer-field-reset"
                      title="Reset to default"
                      :disabled="asImage(layer).scale === IMAGE_LAYER_DEFAULTS.scale"
                      @click="patchLayer(layer.id, { scale: IMAGE_LAYER_DEFAULTS.scale })"
                    >
                      ×
                    </button>
                  </span>
                  <input
                    type="range"
                    min="0.25"
                    max="2"
                    step="0.05"
                    class="w-full accent-[#ff2d95]"
                    :value="asImage(layer).scale"
                    @input="patchLayer(layer.id, { scale: Number(($event.target as HTMLInputElement).value) })"
                  />
                </label>
                <LayerParamModulationButton
                  :layer="layer"
                  :frequency-bands="frequencyBands"
                  layer-type="image"
                  param-key="scale"
                  @patch="patchLayerModulations(layer.id, $event)"
                />
              </div>

              <div class="layer-param-stack">
                <label class="studio-label">
                  <span class="layer-field-head">
                    <span>Position X</span>
                    <button
                      type="button"
                      class="layer-field-reset"
                      title="Reset to default"
                      :disabled="asImage(layer).offsetX === IMAGE_LAYER_DEFAULTS.offsetX"
                      @click="patchLayer(layer.id, { offsetX: IMAGE_LAYER_DEFAULTS.offsetX })"
                    >
                      ×
                    </button>
                  </span>
                  <input
                    type="range"
                    min="-1"
                    max="1"
                    step="0.01"
                    class="w-full accent-[#ff2d95]"
                    :value="asImage(layer).offsetX"
                    @input="patchLayer(layer.id, { offsetX: Number(($event.target as HTMLInputElement).value) })"
                  />
                </label>
                <LayerParamModulationButton
                  :layer="layer"
                  :frequency-bands="frequencyBands"
                  layer-type="image"
                  param-key="offsetX"
                  @patch="patchLayerModulations(layer.id, $event)"
                />
              </div>

              <div class="layer-param-stack">
                <label class="studio-label">
                  <span class="layer-field-head">
                    <span>Position Y</span>
                    <button
                      type="button"
                      class="layer-field-reset"
                      title="Reset to default"
                      :disabled="asImage(layer).offsetY === IMAGE_LAYER_DEFAULTS.offsetY"
                      @click="patchLayer(layer.id, { offsetY: IMAGE_LAYER_DEFAULTS.offsetY })"
                    >
                      ×
                    </button>
                  </span>
                  <input
                    type="range"
                    min="-1"
                    max="1"
                    step="0.01"
                    class="w-full accent-[#ff2d95]"
                    :value="asImage(layer).offsetY"
                    @input="patchLayer(layer.id, { offsetY: Number(($event.target as HTMLInputElement).value) })"
                  />
                </label>
                <LayerParamModulationButton
                  :layer="layer"
                  :frequency-bands="frequencyBands"
                  layer-type="image"
                  param-key="offsetY"
                  @patch="patchLayerModulations(layer.id, $event)"
                />
              </div>

              <div class="layer-param-stack">
                <label class="studio-label">
                  <span class="layer-field-head">
                    <span>Rotation</span>
                    <button
                      type="button"
                      class="layer-field-reset"
                      title="Reset to default"
                      :disabled="asImage(layer).rotation === IMAGE_LAYER_DEFAULTS.rotation"
                      @click="patchLayer(layer.id, { rotation: IMAGE_LAYER_DEFAULTS.rotation })"
                    >
                      ×
                    </button>
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    step="1"
                    class="w-full accent-[#ff2d95]"
                    :value="asImage(layer).rotation"
                    @input="patchLayer(layer.id, { rotation: Number(($event.target as HTMLInputElement).value) })"
                  />
                </label>
                <LayerParamModulationButton
                  :layer="layer"
                  :frequency-bands="frequencyBands"
                  layer-type="image"
                  param-key="rotation"
                  @patch="patchLayerModulations(layer.id, $event)"
                />
              </div>

              <div class="space-y-2">
                <div class="layer-field-head">
                  <label class="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      class="accent-[#ff2d95] w-4 h-4"
                      :checked="asImage(layer).flipH"
                      @change="patchLayer(layer.id, { flipH: ($event.target as HTMLInputElement).checked })"
                    />
                    Flip horizontal
                  </label>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="!asImage(layer).flipH"
                    @click="patchLayer(layer.id, { flipH: IMAGE_LAYER_DEFAULTS.flipH })"
                  >
                    ×
                  </button>
                </div>
                <div class="layer-field-head">
                  <label class="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      class="accent-[#ff2d95] w-4 h-4"
                      :checked="asImage(layer).flipV"
                      @change="patchLayer(layer.id, { flipV: ($event.target as HTMLInputElement).checked })"
                    />
                    Flip vertical
                  </label>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="!asImage(layer).flipV"
                    @click="patchLayer(layer.id, { flipV: IMAGE_LAYER_DEFAULTS.flipV })"
                  >
                    ×
                  </button>
                </div>
              </div>

              <label class="studio-label">
                <span class="layer-field-head">
                  <span>Tint</span>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="asImage(layer).tint === IMAGE_LAYER_DEFAULTS.tint"
                    @click="patchLayer(layer.id, { tint: IMAGE_LAYER_DEFAULTS.tint })"
                  >
                    ×
                  </button>
                </span>
                <div class="flex items-center gap-2">
                  <input
                    type="color"
                    class="studio-color w-12 shrink-0"
                    :value="toColorInputValue(asImage(layer).tint, '#ffffff')"
                    @input="patchLayer(layer.id, { tint: ($event.target as HTMLInputElement).value })"
                  />
                  <input
                    type="text"
                    class="input-field flex-1 font-mono text-xs normal-case tracking-normal"
                    :value="asImage(layer).tint"
                    @input="patchLayer(layer.id, { tint: ($event.target as HTMLInputElement).value })"
                  />
                </div>
              </label>
            </template>

            <div class="layer-param-stack">
              <label class="studio-label">
                <span class="layer-field-head">
                  <span>Opacity</span>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="layer.opacity === IMAGE_LAYER_DEFAULTS.opacity"
                    @click="patchLayer(layer.id, { opacity: IMAGE_LAYER_DEFAULTS.opacity })"
                  >
                    ×
                  </button>
                </span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  class="w-full accent-[#ff2d95]"
                  :value="layer.opacity"
                  @input="patchLayer(layer.id, { opacity: Number(($event.target as HTMLInputElement).value) })"
                />
              </label>
              <LayerParamModulationButton
                :layer="layer"
                :frequency-bands="frequencyBands"
                layer-type="image"
                param-key="opacity"
                @patch="patchLayerModulations(layer.id, $event)"
              />
            </div>

            <button
              type="button"
              class="btn-ghost w-full text-sm text-red-300 border border-red-500/20"
              @click="deleteLayer(layer.id)"
            >
              Delete layer
            </button>
          </div>

          <div
            v-show="isExpanded(layer.id) && layer.type === 'text'"
            class="layer-accordion-body p-3 space-y-3 border-t border-white/5"
          >
            <label class="studio-label">
              <span class="layer-field-head">
                <span>Text</span>
                <button
                  type="button"
                  class="layer-field-reset"
                  title="Reset to default"
                  :disabled="asText(layer).text === TEXT_LAYER_DEFAULTS.text"
                  @click="patchLayer(layer.id, { text: TEXT_LAYER_DEFAULTS.text })"
                >
                  ×
                </button>
              </span>
              <textarea
                rows="3"
                class="input-field normal-case tracking-normal resize-y min-h-[72px]"
                :value="asText(layer).text"
                @input="patchLayer(layer.id, { text: ($event.target as HTMLTextAreaElement).value })"
              />
            </label>

            <label class="studio-label">
              <span class="layer-field-head">
                <span>Color</span>
                <button
                  type="button"
                  class="layer-field-reset"
                  title="Reset to default"
                  :disabled="asText(layer).color === TEXT_LAYER_DEFAULTS.color"
                  @click="patchLayer(layer.id, { color: TEXT_LAYER_DEFAULTS.color })"
                >
                  ×
                </button>
              </span>
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  class="studio-color w-12 shrink-0"
                  :value="toColorInputValue(asText(layer).color, '#ffffff')"
                  @input="patchLayer(layer.id, { color: ($event.target as HTMLInputElement).value })"
                />
                <input
                  type="text"
                  class="input-field flex-1 font-mono text-xs normal-case tracking-normal"
                  :value="asText(layer).color"
                  @input="patchLayer(layer.id, { color: ($event.target as HTMLInputElement).value })"
                />
              </div>
            </label>

            <div class="layer-param-stack">
              <label class="studio-label">
                <span class="layer-field-head">
                  <span>Font size</span>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="asText(layer).fontSize === TEXT_LAYER_DEFAULTS.fontSize"
                    @click="patchLayer(layer.id, { fontSize: TEXT_LAYER_DEFAULTS.fontSize })"
                  >
                    ×
                  </button>
                </span>
                <input
                  type="range"
                  min="12"
                  max="160"
                  step="1"
                  class="w-full accent-[#ff2d95]"
                  :value="asText(layer).fontSize"
                  @input="patchLayer(layer.id, { fontSize: Number(($event.target as HTMLInputElement).value) })"
                />
              </label>
              <LayerParamModulationButton
                :layer="layer"
                :frequency-bands="frequencyBands"
                layer-type="text"
                param-key="fontSize"
                @patch="patchLayerModulations(layer.id, $event)"
              />
            </div>

            <label class="studio-label">
              <span class="layer-field-head">
                <span>Align</span>
                <button
                  type="button"
                  class="layer-field-reset"
                  title="Reset to default"
                  :disabled="asText(layer).textAlign === TEXT_LAYER_DEFAULTS.textAlign"
                  @click="patchLayer(layer.id, { textAlign: TEXT_LAYER_DEFAULTS.textAlign })"
                >
                  ×
                </button>
              </span>
              <select
                class="input-field normal-case tracking-normal"
                :value="asText(layer).textAlign"
                @change="patchLayer(layer.id, { textAlign: ($event.target as HTMLSelectElement).value as TextAlign })"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </label>

            <div class="layer-param-stack">
              <label class="studio-label">
                <span class="layer-field-head">
                  <span>Scale</span>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="asText(layer).scale === TEXT_LAYER_DEFAULTS.scale"
                    @click="patchLayer(layer.id, { scale: TEXT_LAYER_DEFAULTS.scale })"
                  >
                    ×
                  </button>
                </span>
                <input
                  type="range"
                  min="0.25"
                  max="2"
                  step="0.05"
                  class="w-full accent-[#ff2d95]"
                  :value="asText(layer).scale"
                  @input="patchLayer(layer.id, { scale: Number(($event.target as HTMLInputElement).value) })"
                />
              </label>
              <LayerParamModulationButton
                :layer="layer"
                :frequency-bands="frequencyBands"
                layer-type="text"
                param-key="scale"
                @patch="patchLayerModulations(layer.id, $event)"
              />
            </div>

            <div class="layer-param-stack">
              <label class="studio-label">
                <span class="layer-field-head">
                  <span>Position X</span>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="asText(layer).offsetX === TEXT_LAYER_DEFAULTS.offsetX"
                    @click="patchLayer(layer.id, { offsetX: TEXT_LAYER_DEFAULTS.offsetX })"
                  >
                    ×
                  </button>
                </span>
                <input
                  type="range"
                  min="-1"
                  max="1"
                  step="0.01"
                  class="w-full accent-[#ff2d95]"
                  :value="asText(layer).offsetX"
                  @input="patchLayer(layer.id, { offsetX: Number(($event.target as HTMLInputElement).value) })"
                />
              </label>
              <LayerParamModulationButton
                :layer="layer"
                :frequency-bands="frequencyBands"
                layer-type="text"
                param-key="offsetX"
                @patch="patchLayerModulations(layer.id, $event)"
              />
            </div>

            <div class="layer-param-stack">
              <label class="studio-label">
                <span class="layer-field-head">
                  <span>Position Y</span>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="asText(layer).offsetY === TEXT_LAYER_DEFAULTS.offsetY"
                    @click="patchLayer(layer.id, { offsetY: TEXT_LAYER_DEFAULTS.offsetY })"
                  >
                    ×
                  </button>
                </span>
                <input
                  type="range"
                  min="-1"
                  max="1"
                  step="0.01"
                  class="w-full accent-[#ff2d95]"
                  :value="asText(layer).offsetY"
                  @input="patchLayer(layer.id, { offsetY: Number(($event.target as HTMLInputElement).value) })"
                />
              </label>
              <LayerParamModulationButton
                :layer="layer"
                :frequency-bands="frequencyBands"
                layer-type="text"
                param-key="offsetY"
                @patch="patchLayerModulations(layer.id, $event)"
              />
            </div>

            <div class="layer-param-stack">
              <label class="studio-label">
                <span class="layer-field-head">
                  <span>Rotation</span>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="asText(layer).rotation === TEXT_LAYER_DEFAULTS.rotation"
                    @click="patchLayer(layer.id, { rotation: TEXT_LAYER_DEFAULTS.rotation })"
                  >
                    ×
                  </button>
                </span>
                <input
                  type="range"
                  min="0"
                  max="360"
                  step="1"
                  class="w-full accent-[#ff2d95]"
                  :value="asText(layer).rotation"
                  @input="patchLayer(layer.id, { rotation: Number(($event.target as HTMLInputElement).value) })"
                />
              </label>
              <LayerParamModulationButton
                :layer="layer"
                :frequency-bands="frequencyBands"
                layer-type="text"
                param-key="rotation"
                @patch="patchLayerModulations(layer.id, $event)"
              />
            </div>

            <div class="layer-param-stack">
              <label class="studio-label">
                <span class="layer-field-head">
                  <span>Opacity</span>
                  <button
                    type="button"
                    class="layer-field-reset"
                    title="Reset to default"
                    :disabled="layer.opacity === TEXT_LAYER_DEFAULTS.opacity"
                    @click="patchLayer(layer.id, { opacity: TEXT_LAYER_DEFAULTS.opacity })"
                  >
                    ×
                  </button>
                </span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  class="w-full accent-[#ff2d95]"
                  :value="layer.opacity"
                  @input="patchLayer(layer.id, { opacity: Number(($event.target as HTMLInputElement).value) })"
                />
              </label>
              <LayerParamModulationButton
                :layer="layer"
                :frequency-bands="frequencyBands"
                layer-type="text"
                param-key="opacity"
                @patch="patchLayerModulations(layer.id, $event)"
              />
            </div>

            <button
              type="button"
              class="btn-ghost w-full text-sm text-red-300 border border-red-500/20"
              @click="deleteLayer(layer.id)"
            >
              Delete layer
            </button>
          </div>
        </section>

        <div class="layer-insert-row relative flex justify-center py-1.5 border-b border-white/5 bg-black/10">
          <button
            type="button"
            class="layer-add-btn"
            title="Add layer below"
            @click="toggleAddMenu(index, $event)"
          >
            +
          </button>
          <div
            v-if="openAddMenuAfterIndex === index"
            class="absolute left-1/2 top-full z-30 mt-1 min-w-[140px] -translate-x-1/2 rounded-lg border border-white/10 bg-[#14141a] shadow-xl py-1"
          >
            <button
              type="button"
              class="w-full text-left px-3 py-2 text-sm text-gray-200 hover:bg-white/5"
              @click="insertImageLayerAfter(index)"
            >
              {{ LAYER_TYPE_LABELS.image }}
            </button>
            <button
              type="button"
              class="w-full text-left px-3 py-2 text-sm text-gray-200 hover:bg-white/5"
              @click="insertTextLayerAfter(index)"
            >
              {{ LAYER_TYPE_LABELS.text }}
            </button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.studio-section-header {
  @apply w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-gray-400 hover:bg-white/5 transition-colors cursor-pointer;
}
.studio-label {
  @apply flex flex-col gap-1 text-[10px] uppercase tracking-wider text-gray-500;
}
.studio-color {
  @apply h-9 rounded cursor-pointer bg-transparent border border-white/10 p-0.5;
}
.layer-accordion-header {
  @apply gap-2;
}
.layer-accordion--active .layer-accordion-header {
  @apply bg-accent/10 text-white;
}
.layer-accordion-name-input {
  @apply block w-full min-w-0 text-sm truncate text-white bg-transparent border-0 p-0 outline-none
    normal-case tracking-normal placeholder:text-gray-500
    focus:ring-1 focus:ring-accent/40 rounded;
}
.layer-accordion-body {
  @apply bg-black/20;
}
.layer-field-head {
  @apply flex items-center justify-between gap-2 w-full;
}
.layer-field-reset {
  @apply shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none disabled:hover:bg-transparent disabled:hover:text-gray-500;
}
.layer-param-stack {
  @apply flex flex-col gap-1.5;
}
.layer-add-btn {
  @apply w-7 h-7 flex items-center justify-center rounded-full text-base leading-none text-gray-400 border border-white/10 hover:text-white hover:border-accent/50 hover:bg-accent/10 transition-colors;
}
</style>