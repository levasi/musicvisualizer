<script setup lang="ts">
import {
  formatSpectrumHz,
  hzRangeFromLogCenter,
  hzToLogX,
  logXToHz,
  sampleSpectrumBars,
  shapeSpectrumBarHeight,
  SPECTRUM_BAND_HALF_WIDTH_LOG,
  SPECTRUM_HZ_LABELS,
} from '~/utils/frequencySpectrum'

import type { FrequencySpectrumFrame, SpectrumFrequencyBand } from '~/types/frequencySpectrum'

import { SpectrumBandHitTrackerStore } from '~/utils/spectrumBandHits'

const props = defineProps<{
  getFrame: () => FrequencySpectrumFrame | null | undefined
  frequencyBands: SpectrumFrequencyBand[]
}>()

const emit = defineEmits<{
  'update:frequencyBands': [bands: SpectrumFrequencyBand[]]
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const wrapRef = ref<HTMLDivElement | null>(null)
const hoverHz = ref<number | null>(null)
const hoverXCss = ref(0)
const hoverCanvasX = ref<number | null>(null)
const dragHz = ref<number | null>(null)
const dragXCss = ref(0)
const canvasLayoutTick = ref(0)

const tooltipHz = computed(() => {
  if (isDraggingBand.value && dragHz.value != null) return dragHz.value
  if (!isDraggingBand.value && hoverHz.value != null) return hoverHz.value
  return null
})

const tooltipXCss = computed(() => (isDraggingBand.value ? dragXCss.value : hoverXCss.value))

const PLOT_BOTTOM_PAD_RATIO = 0.14

const tooltipTopCss = computed(() => {
  canvasLayoutTick.value
  const canvas = canvasRef.value
  if (!canvas) return 0
  const rect = canvas.getBoundingClientRect()
  return rect.height * (1 - PLOT_BOTTOM_PAD_RATIO)
})

const selectedBandId = ref<string | null>(null)
const editingBandId = ref<string | null>(null)
const editingName = ref('')

const BAR_COUNT = 72
const MIN_HZ = 20
const MAX_HZ = 16_000
interface BandOverlayStyle {
  fill: string
  stroke: string
  edge: string
}

const CUSTOM_STYLE: BandOverlayStyle = {
  fill: 'rgba(120, 230, 140, 0.12)',
  stroke: 'rgba(120, 230, 140, 0.5)',
  edge: 'rgba(120, 230, 140, 0.28)',
}

const CUSTOM_STYLE_SELECTED: BandOverlayStyle = {
  fill: 'rgba(120, 230, 140, 0.2)',
  stroke: 'rgba(160, 255, 175, 0.85)',
  edge: 'rgba(160, 255, 175, 0.45)',
}

const CUSTOM_STYLE_HIT: BandOverlayStyle = {
  fill: 'rgba(160, 255, 175, 0.28)',
  stroke: 'rgba(200, 255, 210, 0.95)',
  edge: 'rgba(200, 255, 210, 0.55)',
}

const bandHitStore = new SpectrumBandHitTrackerStore()
const bandHitLevels = ref<Record<string, number>>({})

let rafId = 0
let ro: ResizeObserver | null = null
const isDraggingBand = ref(false)
let dragBandId: string | null = null
let pointerDownHz: number | null = null
let didDrag = false

function clampHz(hz: number) {
  return Math.max(MIN_HZ, Math.min(MAX_HZ, hz))
}

function newBandId() {
  return globalThis.crypto?.randomUUID?.() ?? `band-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function setBands(next: SpectrumFrequencyBand[]) {
  emit('update:frequencyBands', next)
}

function patchBand(id: string, patch: Partial<SpectrumFrequencyBand>) {
  setBands(props.frequencyBands.map(b => (b.id === id ? { ...b, ...patch } : b)))
}

function bandRange(band: SpectrumFrequencyBand) {
  return hzRangeFromLogCenter(band.centerHz, SPECTRUM_BAND_HALF_WIDTH_LOG, MIN_HZ, MAX_HZ)
}

function customBandAtHz(hz: number): SpectrumFrequencyBand | null {
  return props.frequencyBands.find((band) => {
    const { lowHz, highHz } = bandRange(band)
    return hz >= lowHz && hz <= highHz
  }) ?? null
}

function setDragTooltip(clientX: number, hz: number) {
  dragHz.value = Math.round(clampHz(hz))
  const canvas = canvasRef.value
  if (canvas) {
    const rect = canvas.getBoundingClientRect()
    dragXCss.value = clientX - rect.left
  }
}

function clientXToHz(clientX: number) {
  const canvas = canvasRef.value
  if (!canvas) return MIN_HZ
  const rect = canvas.getBoundingClientRect()
  const xCss = clientX - rect.left
  return logXToHz(xCss, rect.width, MIN_HZ, MAX_HZ)
}

function addCustomBand(centerHz: number) {
  const band: SpectrumFrequencyBand = {
    id: newBandId(),
    name: `Band ${props.frequencyBands.length + 1}`,
    centerHz: Math.round(clampHz(centerHz)),
  }
  setBands([...props.frequencyBands, band])
  selectedBandId.value = band.id
}

function removeCustomBand(id: string) {
  setBands(props.frequencyBands.filter(b => b.id !== id))
  bandHitStore.removeBand(id)
  const next = { ...bandHitLevels.value }
  delete next[id]
  bandHitLevels.value = next
  if (selectedBandId.value === id) selectedBandId.value = null
  if (editingBandId.value === id) editingBandId.value = null
}

function updateCustomBandHits(frame: FrequencySpectrumFrame) {
  bandHitStore.update(props.frequencyBands, {
    data: frame.data,
    sampleRate: frame.sampleRate,
    fftSize: frame.fftSize,
  })
  const next: Record<string, number> = {}
  for (const band of props.frequencyBands) {
    next[band.id] = bandHitStore.getDisplayLevel(band.id)
  }
  bandHitLevels.value = next
}

function customBandLabelClass(bandId: string) {
  const level = bandHitLevels.value[bandId] ?? 0
  const isHit = level >= 0.95
  const isSelected = selectedBandId.value === bandId

  if (isHit) {
    return 'border-[#c8ffd4] bg-[#142818]/95 text-white shadow-[0_0_16px_rgba(160,255,175,0.9)] transition-[box-shadow,color,background-color,border-color] duration-75'
  }
  if (isSelected) {
    return 'border-[#b8ffc8]/80 bg-[#0a0a0f]/95 text-[#b8ffc8]'
  }
  if (level > 0.12) {
    return 'border-[#8ef0a8]/65 bg-[#0a0a0f]/90 text-[#a8f8b8]'
  }
  return 'border-[#8ef0a8]/50 bg-[#0a0a0f]/90 text-[#8ef0a8]'
}

function customBandOverlayStyle(bandId: string): BandOverlayStyle {
  const level = bandHitLevels.value[bandId] ?? 0
  if (level >= 0.95) return CUSTOM_STYLE_HIT
  if (selectedBandId.value === bandId) return CUSTOM_STYLE_SELECTED
  return CUSTOM_STYLE
}

function customBandLabelStyle(band: SpectrumFrequencyBand) {
  const canvas = canvasRef.value
  if (!canvas) return {}
  const rect = canvas.getBoundingClientRect()
  const { lowHz, highHz } = bandRange(band)
  const xLo = hzToLogX(lowHz, rect.width, MIN_HZ, MAX_HZ)
  const xHi = hzToLogX(highHz, rect.width, MIN_HZ, MAX_HZ)
  return {
    left: `${(xLo + xHi) / 2}px`,
    top: '4px',
  }
}

function startRename(band: SpectrumFrequencyBand) {
  editingBandId.value = band.id
  editingName.value = band.name
  selectedBandId.value = band.id
  nextTick(() => {
    const input = document.querySelector<HTMLInputElement>(`[data-band-rename="${band.id}"]`)
    input?.focus()
    input?.select()
  })
}

function commitRename() {
  const id = editingBandId.value
  if (!id) return
  const name = editingName.value.trim()
  if (name) {
    patchBand(id, { name })
  }
  editingBandId.value = null
  editingName.value = ''
}

function cancelRename() {
  editingBandId.value = null
  editingName.value = ''
}

function onWindowPointerMove(event: MouseEvent) {
  if (!dragBandId) return
  const hz = clampHz(clientXToHz(event.clientX))
  patchBand(dragBandId, { centerHz: Math.round(hz) })
  setDragTooltip(event.clientX, hz)
  didDrag = true
  isDraggingBand.value = true
}

function endPointerDrag() {
  window.removeEventListener('mousemove', onWindowPointerMove)
  window.removeEventListener('mouseup', onWindowPointerUp)
  dragBandId = null
  isDraggingBand.value = false
  dragHz.value = null
}

function onWindowPointerUp() {
  const wasDragging = didDrag
  endPointerDrag()

  if (!wasDragging && pointerDownHz != null) {
    const hit = customBandAtHz(pointerDownHz)
    if (!hit) addCustomBand(pointerDownHz)
  }
  pointerDownHz = null
  didDrag = false
}

function onCanvasPointerDown(event: MouseEvent) {
  if (editingBandId.value) return
  const hz = clientXToHz(event.clientX)
  const hit = customBandAtHz(hz)
  pointerDownHz = hz
  didDrag = false

  if (hit) {
    selectedBandId.value = hit.id
    dragBandId = hit.id
    isDraggingBand.value = true
    setDragTooltip(event.clientX, hz)
  } else {
    selectedBandId.value = null
    dragBandId = null
  }

  window.addEventListener('mousemove', onWindowPointerMove)
  window.addEventListener('mouseup', onWindowPointerUp)
}

function onCanvasPointerDownLabel(event: MouseEvent, band: SpectrumFrequencyBand) {
  event.stopPropagation()
  if (editingBandId.value) return
  selectedBandId.value = band.id
  pointerDownHz = band.centerHz
  didDrag = false
  dragBandId = band.id
  isDraggingBand.value = true
  setDragTooltip(event.clientX, band.centerHz)
  window.addEventListener('mousemove', onWindowPointerMove)
  window.addEventListener('mouseup', onWindowPointerUp)
}

function onKeyDown(event: KeyboardEvent) {
  if (editingBandId.value) return
  if ((event.key === 'Delete' || event.key === 'Backspace') && selectedBandId.value) {
    event.preventDefault()
    removeCustomBand(selectedBandId.value)
  }
}

function resizeCanvas() {
  const canvas = canvasRef.value
  const wrap = wrapRef.value
  if (!canvas || !wrap) return

  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = Math.max(1, Math.floor(wrap.clientWidth * dpr))
  const h = Math.max(1, Math.floor(wrap.clientHeight * dpr))
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  canvasLayoutTick.value++
}

function drawIsolatedBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  plotTop: number,
  plotBottom: number,
  plotH: number,
  lowHz: number,
  highHz: number,
  style: BandOverlayStyle,
) {
  const xLo = hzToLogX(lowHz, w, MIN_HZ, MAX_HZ)
  const xHi = hzToLogX(highHz, w, MIN_HZ, MAX_HZ)

  ctx.fillStyle = style.fill
  ctx.fillRect(xLo, plotTop, xHi - xLo, plotH)
  ctx.strokeStyle = style.stroke
  ctx.lineWidth = Math.max(1, dprLine())
  ctx.strokeRect(xLo, plotTop, xHi - xLo, plotH)

  ctx.strokeStyle = style.edge
  ctx.setLineDash([4 * (window.devicePixelRatio || 1), 4 * (window.devicePixelRatio || 1)])
  ctx.beginPath()
  ctx.moveTo(xLo, plotTop)
  ctx.lineTo(xLo, plotBottom)
  ctx.moveTo(xHi, plotTop)
  ctx.lineTo(xHi, plotBottom)
  ctx.stroke()
  ctx.setLineDash([])
}

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return

  resizeCanvas()
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const w = canvas.width
  const h = canvas.height
  const padBottom = Math.floor(h * 0.14)
  const padTop = Math.max(Math.floor(22 * (window.devicePixelRatio || 1)), Math.floor(h * 0.1))
  const plotTop = padTop
  const plotBottom = h - padBottom
  const plotH = Math.max(8, plotBottom - plotTop)
  const maxBarH = plotH

  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#0a0a0f'
  ctx.fillRect(0, 0, w, h)

  const frame = props.getFrame?.()
  if (!frame?.data?.length || !frame.isActive) {
    ctx.fillStyle = 'rgba(120,120,140,0.5)'
    ctx.font = `${Math.floor(h * 0.12)}px Inter, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillText('Load audio to see spectrum', w / 2, h / 2)
    return
  }

  for (const band of props.frequencyBands) {
    const { lowHz, highHz } = bandRange(band)
    drawIsolatedBand(
      ctx,
      w,
      plotTop,
      plotBottom,
      plotH,
      lowHz,
      highHz,
      customBandOverlayStyle(band.id),
    )
  }

  for (const hz of SPECTRUM_HZ_LABELS) {
    const x = hzToLogX(hz, w, MIN_HZ, MAX_HZ)
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'
    ctx.beginPath()
    ctx.moveTo(x, plotTop)
    ctx.lineTo(x, plotBottom)
    ctx.stroke()
  }

  const bars = sampleSpectrumBars(
    frame.data,
    frame.sampleRate,
    frame.fftSize,
    BAR_COUNT,
    MIN_HZ,
    MAX_HZ,
  )
  const barW = w / BAR_COUNT
  const gap = Math.max(1, Math.floor(barW * 0.12))
  const barHeights = shapeSpectrumBarHeight(bars, maxBarH, 0.58)

  for (let i = 0; i < barHeights.length; i++) {
    const v = bars[i] ?? 0
    const barH = barHeights[i] ?? 2
    const x = i * barW + gap / 2
    const y = plotBottom - barH

    const grad = ctx.createLinearGradient(0, y, 0, plotBottom)
    grad.addColorStop(0, '#ff2d95')
    grad.addColorStop(0.45, '#a855f7')
    grad.addColorStop(1, '#4d9fff')
    ctx.fillStyle = grad
    ctx.globalAlpha = 0.3 + Math.min(1, v) * 0.55
    ctx.fillRect(x, y, barW - gap, barH)
  }
  ctx.globalAlpha = 1

  ctx.fillStyle = 'rgba(160,160,180,0.7)'
  ctx.font = `${Math.max(9, Math.floor(h * 0.1))}px Inter, system-ui, sans-serif`
  ctx.textAlign = 'center'
  for (const hz of SPECTRUM_HZ_LABELS) {
    const label = hz >= 1000 ? `${hz / 1000}k` : String(hz)
    const x = hzToLogX(hz, w, MIN_HZ, MAX_HZ)
    ctx.fillText(label, x, h - Math.floor(padBottom * 0.35))
  }

  const hx = hoverCanvasX.value
  if (hx != null) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
    ctx.lineWidth = Math.max(1, dprLine())
    ctx.beginPath()
    ctx.moveTo(hx, plotTop)
    ctx.lineTo(hx, plotBottom)
    ctx.stroke()
  }
}

function onPointerMove(event: MouseEvent) {
  const canvas = canvasRef.value
  if (!canvas || isDraggingBand.value) return
  const rect = canvas.getBoundingClientRect()
  if (rect.width <= 0) return
  const xCss = event.clientX - rect.left
  const scale = canvas.width / rect.width
  hoverXCss.value = xCss
  hoverCanvasX.value = xCss * scale
  hoverHz.value = logXToHz(xCss, rect.width, MIN_HZ, MAX_HZ)
}

function onPointerLeave() {
  if (isDraggingBand.value) return
  hoverHz.value = null
  hoverCanvasX.value = null
}

function dprLine() {
  return (window.devicePixelRatio || 1) * 0.75
}

function tick() {
  const frame = props.getFrame?.()
  if (frame?.data?.length && frame.isActive && props.frequencyBands.length) {
    updateCustomBandHits(frame)
  } else {
    bandHitLevels.value = {}
  }

  draw()
  rafId = requestAnimationFrame(tick)
}

onMounted(() => {
  ro = new ResizeObserver(() => resizeCanvas())
  if (wrapRef.value) ro.observe(wrapRef.value)
  rafId = requestAnimationFrame(tick)
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  ro?.disconnect()
  cancelAnimationFrame(rafId)
  endPointerDrag()
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
  <div ref="wrapRef" class="freq-graph panel px-3 py-2.5 shrink-0">
    <p class="text-[10px] uppercase tracking-widest text-gray-500 mb-1.5">
      Frequency spectrum
    </p>
    <div class="freq-graph-canvas-wrap relative rounded-lg border border-white/5 overflow-hidden bg-[#0a0a0f]">
      <canvas
        ref="canvasRef"
        class="block w-full h-[128px] sm:h-[156px] cursor-crosshair"
        aria-label="Real-time audio frequency spectrum"
        @mousemove="onPointerMove"
        @mouseleave="onPointerLeave"
        @mousedown="onCanvasPointerDown"
      />
      <div
        v-for="band in frequencyBands"
        :key="band.id"
        class="absolute z-20 -translate-x-1/2 flex items-center gap-0.5 pointer-events-auto"
        :class="selectedBandId === band.id ? 'z-30' : ''"
        :style="customBandLabelStyle(band)"
        @mousedown="onCanvasPointerDownLabel($event, band)"
      >
        <input
          v-if="editingBandId === band.id"
          :data-band-rename="band.id"
          v-model="editingName"
          type="text"
          class="w-24 max-w-[40vw] px-1.5 py-0.5 rounded border border-[#8ef0a8]/70 bg-[#0a0a0f] text-[10px] font-semibold text-[#b8ffc8] outline-none"
          @mousedown.stop
          @click.stop
          @blur="commitRename"
          @keydown.enter.prevent="commitRename"
          @keydown.escape.prevent="cancelRename"
        >
        <span
          v-else
          class="px-1.5 py-0.5 rounded border text-[10px] font-semibold tabular-nums cursor-grab active:cursor-grabbing select-none"
          :class="customBandLabelClass(band.id)"
          @dblclick.stop="startRename(band)"
        >
          {{ band.name }}
        </span>
        <button
          v-if="selectedBandId === band.id && editingBandId !== band.id"
          type="button"
          class="w-4 h-4 flex items-center justify-center rounded text-[10px] leading-none text-gray-400 hover:text-white hover:bg-white/10"
          title="Remove band"
          @mousedown.stop
          @click.stop="removeCustomBand(band.id)"
        >
          ×
        </button>
      </div>
      <div
        v-if="tooltipHz != null"
        class="freq-graph-tooltip pointer-events-none absolute z-10 px-2 py-0.5 rounded-md border border-white/40 bg-[#0a0a0f]/95 text-[10px] font-medium text-gray-200 tabular-nums shadow-lg -translate-x-1/2 -translate-y-full"
        :style="{ left: `${tooltipXCss}px`, top: `${tooltipTopCss}px` }"
      >
        {{ formatSpectrumHz(tooltipHz) }}
      </div>
    </div>
    <p class="text-[9px] text-gray-600 mt-1.5 leading-snug">
      Log scale · hover for frequency · click to add band · drag to move · double-click to rename
    </p>
  </div>
</template>
