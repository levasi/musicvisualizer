<script setup lang="ts">
import { formatKickBandLabel, resolveKickIsolatedBand } from '~/utils/kickFrequency'
import { formatSnareBandLabel, resolveSnareIsolatedBand } from '~/utils/snareFrequency'
import {
  formatSpectrumHz,
  hzToLogX,
  logXToHz,
  sampleSpectrumBars,
  shapeSpectrumBarHeight,
  SPECTRUM_HZ_LABELS,
} from '~/utils/frequencySpectrum'

import type { FrequencySpectrumFrame } from '~/types/frequencySpectrum'

const props = defineProps<{
  getFrame: () => FrequencySpectrumFrame | null | undefined
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const wrapRef = ref<HTMLDivElement | null>(null)
const hoverHz = ref<number | null>(null)
const hoverXCss = ref(0)
const hoverCanvasX = ref<number | null>(null)

const BAR_COUNT = 72
const MIN_HZ = 20
const MAX_HZ = 16_000

interface BandOverlayStyle {
  fill: string
  stroke: string
  edge: string
  labelStroke: string
  labelBg: string
  labelText: string
}

const KICK_STYLE: BandOverlayStyle = {
  fill: 'rgba(255, 45, 149, 0.14)',
  stroke: 'rgba(255, 45, 149, 0.55)',
  edge: 'rgba(255, 45, 149, 0.25)',
  labelStroke: 'rgba(255, 45, 149, 0.7)',
  labelBg: 'rgba(8, 8, 12, 0.92)',
  labelText: '#ff6eb4',
}

const SNARE_STYLE: BandOverlayStyle = {
  fill: 'rgba(77, 159, 255, 0.14)',
  stroke: 'rgba(77, 159, 255, 0.55)',
  edge: 'rgba(77, 159, 255, 0.28)',
  labelStroke: 'rgba(77, 159, 255, 0.75)',
  labelBg: 'rgba(8, 8, 12, 0.92)',
  labelText: '#7ec8ff',
}

let rafId = 0
let ro: ResizeObserver | null = null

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
}

function drawIsolatedBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  labelBandH: number,
  plotTop: number,
  plotBottom: number,
  plotH: number,
  canvasH: number,
  lowHz: number,
  highHz: number,
  label: string,
  style: BandOverlayStyle,
  labelRow: 0 | 1,
) {
  const xLo = hzToLogX(lowHz, w, MIN_HZ, MAX_HZ)
  const xHi = hzToLogX(highHz, w, MIN_HZ, MAX_HZ)

  drawBandLabel(ctx, w, labelBandH, xLo, xHi, label, canvasH, style, labelRow)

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
  const labelBandH = Math.max(Math.floor(26 * (window.devicePixelRatio || 1)), Math.floor(h * 0.24))
  const plotTop = labelBandH + Math.floor(h * 0.04)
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

  const kickBand = resolveKickIsolatedBand(
    frame.kickFrequencyHz,
    frame.kickBandHalfWidthHz ?? 25,
  )
  const snareBand = resolveSnareIsolatedBand(
    frame.snareFrequencyHz,
    frame.snareBandHalfWidthHz ?? 100,
  )

  drawIsolatedBand(
    ctx,
    w,
    labelBandH,
    plotTop,
    plotBottom,
    plotH,
    h,
    kickBand.lowHz,
    kickBand.highHz,
    formatKickBandLabel(kickBand.centerHz, kickBand.halfWidthHz),
    KICK_STYLE,
    0,
  )
  drawIsolatedBand(
    ctx,
    w,
    labelBandH,
    plotTop,
    plotBottom,
    plotH,
    h,
    snareBand.lowHz,
    snareBand.highHz,
    formatSnareBandLabel(snareBand.centerHz, snareBand.halfWidthHz),
    SNARE_STYLE,
    1,
  )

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
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  if (rect.width <= 0) return
  const xCss = event.clientX - rect.left
  const scale = canvas.width / rect.width
  hoverXCss.value = xCss
  hoverCanvasX.value = xCss * scale
  hoverHz.value = logXToHz(xCss, rect.width, MIN_HZ, MAX_HZ)
}

function onPointerLeave() {
  hoverHz.value = null
  hoverCanvasX.value = null
}

function drawBandLabel(
  ctx: CanvasRenderingContext2D,
  w: number,
  labelBandH: number,
  xLo: number,
  xHi: number,
  text: string,
  h: number,
  style: BandOverlayStyle,
  labelRow: 0 | 1,
) {
  const fontSize = Math.max(9, Math.floor(h * 0.1))
  ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`
  const centerX = (xLo + xHi) / 2
  const metrics = ctx.measureText(text)
  const padX = 6
  const padY = 3
  const boxW = metrics.width + padX * 2
  const boxH = fontSize + padY * 2
  let boxX = centerX - boxW / 2
  boxX = Math.max(4, Math.min(w - boxW - 4, boxX))
  const rowOffset = labelRow === 0 ? 0 : boxH + 4
  const boxY = Math.max(4, (labelBandH - boxH * 2 - 4) / 2 + rowOffset)

  ctx.fillStyle = style.labelBg
  ctx.strokeStyle = style.labelStroke
  ctx.lineWidth = Math.max(1, dprLine())
  roundRect(ctx, boxX, boxY, boxW, boxH, 4)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = style.labelText
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, boxX + boxW / 2, boxY + boxH / 2)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function dprLine() {
  return (window.devicePixelRatio || 1) * 0.75
}

function tick() {
  draw()
  rafId = requestAnimationFrame(tick)
}

onMounted(() => {
  ro = new ResizeObserver(() => resizeCanvas())
  if (wrapRef.value) ro.observe(wrapRef.value)
  rafId = requestAnimationFrame(tick)
})

onUnmounted(() => {
  ro?.disconnect()
  cancelAnimationFrame(rafId)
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
      />
      <div
        v-if="hoverHz != null"
        class="freq-graph-tooltip pointer-events-none absolute z-10 px-2 py-0.5 rounded-md border border-white/40 bg-[#0a0a0f]/95 text-[10px] font-medium text-gray-200 tabular-nums shadow-lg -translate-x-1/2"
        :style="{ left: `${hoverXCss}px`, top: '6px' }"
      >
        {{ formatSpectrumHz(hoverHz) }}
      </div>
    </div>
    <p class="text-[9px] text-gray-600 mt-1.5 leading-snug">
      Log scale · hover for frequency ·
      <span class="text-[#ff6eb4]">pink</span> = kick ·
      <span class="text-[#7ec8ff]">blue</span> = snare
    </p>
  </div>
</template>
