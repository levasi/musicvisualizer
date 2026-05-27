import type { AnalyserFrame, LegacyVisualizerPreset, VisualizerSettings } from '~/types/visualizer'
import { hexToRgb } from '~/utils/frequencyBands'

export interface RenderContext {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  frame: AnalyserFrame
  settings: VisualizerSettings
  albumImage: HTMLImageElement | null
}

/** Particle state for particle field preset */
interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  hue: number
}

const particlePools = new Map<HTMLCanvasElement, Particle[]>()

function applyGlow(
  ctx: CanvasRenderingContext2D,
  color: string,
  intensity: number,
  blur = 20,
) {
  if (intensity <= 0) return
  const [r, g, b] = hexToRgb(color)
  ctx.shadowBlur = blur * intensity
  ctx.shadowColor = `rgba(${r},${g},${b},${0.9 * intensity})`
}

function clearGlow(ctx: CanvasRenderingContext2D) {
  ctx.shadowBlur = 0
  ctx.shadowColor = 'transparent'
}

function drawBackground(ctx: RenderContext) {
  const { ctx: c, width, height, settings } = ctx
  if (settings.backgroundImage) {
    const img = new Image()
    img.src = settings.backgroundImage
    // Background image is drawn by parent via CSS; canvas uses solid fallback
  }
  c.fillStyle = settings.backgroundColor
  c.fillRect(0, 0, width, height)
}

/** Max radius from center so bars/rings stay inside the canvas */
function safeRadius(width: number, height: number, extentFactor = 1.9): number {
  const half = Math.min(width, height) / 2
  const inset = Math.min(width, height) * 0.04
  return (half - inset) / extentFactor
}

/** Circular spectrum — radial bars from center */
export function renderCircular(ctx: RenderContext) {
  drawBackground(ctx)
  const { ctx: c, width, height, frame, settings } = ctx
  const cx = width / 2
  const cy = height / 2
  const radius = safeRadius(width, height, 1.9)
  const bars = frame.frequencyData.length
  const slice = (Math.PI * 2) / bars

  const [pr, pg, pb] = hexToRgb(settings.primaryColor)
  const [sr, sg, sb] = hexToRgb(settings.secondaryColor)

  for (let i = 0; i < bars; i++) {
    const value = (frame.frequencyData[i]! / 255) * settings.sensitivity
    const barHeight = value * radius * 0.9
    const angle = i * slice - Math.PI / 2

    const t = i / bars
    const r = pr + (sr - pr) * t
    const g = pg + (sg - pg) * t
    const b = pb + (sb - pb) * t

    c.save()
    c.translate(cx, cy)
    c.rotate(angle)
    applyGlow(c, settings.primaryColor, settings.glowIntensity, 12)
    c.fillStyle = `rgba(${r},${g},${b},0.85)`
    c.fillRect(radius, -2, barHeight, 4)
    clearGlow(c)
    c.restore()
  }

  // Center pulse on bass
  const pulseR = radius * 0.35 * (1 + frame.bands.bass * 0.5)
  c.beginPath()
  c.arc(cx, cy, pulseR, 0, Math.PI * 2)
  c.fillStyle = `rgba(${pr},${pg},${pb},${0.15 + frame.bands.bass * 0.3})`
  c.fill()
}

/** Waveform line — time domain oscilloscope */
export function renderWaveform(ctx: RenderContext) {
  drawBackground(ctx)
  const { ctx: c, width, height, frame, settings } = ctx
  const data = frame.waveformData
  const bufferLength = data.length
  const sliceWidth = width / bufferLength

  const [r, g, b] = hexToRgb(settings.primaryColor)
  applyGlow(c, settings.primaryColor, settings.glowIntensity, 16)

  c.lineWidth = 2 + frame.bands.volume * 3
  c.strokeStyle = `rgba(${r},${g},${b},0.9)`
  c.beginPath()

  let x = 0
  for (let i = 0; i < bufferLength; i++) {
    const v = data[i]! / 128.0
    const y = (v * height) / 2

    if (i === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
    x += sliceWidth
  }

  c.lineTo(width, height / 2)
  c.stroke()
  clearGlow(c)

  // Mirror reflection
  c.globalAlpha = 0.25
  c.scale(1, -1)
  c.translate(0, -height)
  c.stroke()
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalAlpha = 1
}

/** Bar spectrum — classic vertical bars */
export function renderBars(ctx: RenderContext) {
  drawBackground(ctx)
  const { ctx: c, width, height, frame, settings } = ctx
  const data = frame.frequencyData
  const barCount = 64
  const step = Math.floor(data.length / barCount)
  const barWidth = (width / barCount) * 0.7
  const gap = (width / barCount) * 0.3

  const [pr, pg, pb] = hexToRgb(settings.primaryColor)
  const [sr, sg, sb] = hexToRgb(settings.secondaryColor)

  for (let i = 0; i < barCount; i++) {
    let sum = 0
    for (let j = 0; j < step; j++) {
      sum += data[i * step + j] ?? 0
    }
    const avg = (sum / step / 255) * settings.sensitivity
    const barHeight = avg * height * 0.85
    const x = i * (barWidth + gap) + gap / 2

    const t = i / barCount
    const r = pr + (sr - pr) * t
    const g = pg + (sg - pg) * t
    const b = pb + (sb - pb) * t

    const gradient = c.createLinearGradient(x, height, x, height - barHeight)
    gradient.addColorStop(0, `rgba(${r},${g},${b},0.4)`)
    gradient.addColorStop(1, `rgba(${r},${g},${b},1)`)

    applyGlow(c, settings.primaryColor, settings.glowIntensity * 0.5, 8)
    c.fillStyle = gradient
    c.fillRect(x, height - barHeight, barWidth, barHeight)
    clearGlow(c)
  }
}

/** Particle field — reactive particles driven by frequency bands */
export function renderParticles(ctx: RenderContext) {
  drawBackground(ctx)
  const { ctx: c, width, height, frame, settings } = ctx
  const canvas = c.canvas

  let particles = particlePools.get(canvas)
  if (!particles || particles.length !== settings.particleCount) {
    particles = Array.from({ length: settings.particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      size: Math.random() * 3 + 1,
      hue: Math.random(),
    }))
    particlePools.set(canvas, particles)
  }

  const energy = frame.bands
  const [pr] = hexToRgb(settings.primaryColor)

  for (const p of particles!) {
    const force = 1 + energy.volume * settings.sensitivity * 3
    p.vx += (Math.random() - 0.5) * energy.treble * 0.5
    p.vy += (Math.random() - 0.5) * energy.bass * 0.5 - energy.bass * 0.3

    p.x += p.vx * force
    p.y += p.vy * force

    if (p.x < 0) p.x = width
    if (p.x > width) p.x = 0
    if (p.y < 0) p.y = height
    if (p.y > height) p.y = 0

    p.size = 1 + energy.mids * 4 * settings.sensitivity

    applyGlow(c, settings.primaryColor, settings.glowIntensity * 0.4, 6)
    c.beginPath()
    c.arc(p.x, p.y, p.size, 0, Math.PI * 2)
    c.fillStyle = `hsla(${pr + p.hue * 60}, 80%, 65%, ${0.5 + energy.volume * 0.5})`
    c.fill()
    clearGlow(c)
  }
}

/** Album art pulse — concentric rings + optional cover */
export function renderAlbumPulse(ctx: RenderContext) {
  drawBackground(ctx)
  const { ctx: c, width, height, frame, settings, albumImage } = ctx
  const cx = width / 2
  const cy = height / 2
  const pulse = 1 + frame.bands.bass * 0.35 * settings.sensitivity
  const maxRingScale = 1.6
  const baseSize = safeRadius(width, height, maxRingScale * pulse)

  const [pr, pg, pb] = hexToRgb(settings.primaryColor)
  const [sr, sg, sb] = hexToRgb(settings.secondaryColor)

  // Pulsing rings
  for (let i = 5; i >= 0; i--) {
    const r = baseSize * pulse * (1 + i * 0.12)
    const alpha = (0.08 + frame.bands.volume * 0.15) * (1 - i * 0.12)
    c.beginPath()
    c.arc(cx, cy, r, 0, Math.PI * 2)
    c.strokeStyle = `rgba(${pr},${pg},${pb},${alpha})`
    c.lineWidth = 2 + frame.bands.treble * 4
    applyGlow(c, settings.secondaryColor, settings.glowIntensity, 24)
    c.stroke()
    clearGlow(c)
  }

  // Album art or placeholder
  const size = baseSize * 1.6 * pulse
  c.save()
  c.beginPath()
  c.arc(cx, cy, size / 2, 0, Math.PI * 2)
  c.closePath()
  c.clip()

  if (albumImage?.complete) {
    c.drawImage(albumImage, cx - size / 2, cy - size / 2, size, size)
  } else {
    const grad = c.createRadialGradient(cx, cy, 0, cx, cy, size / 2)
    grad.addColorStop(0, `rgba(${pr},${pg},${pb},0.9)`)
    grad.addColorStop(1, `rgba(${sr},${sg},${sb},0.3)`)
    c.fillStyle = grad
    c.fillRect(cx - size / 2, cy - size / 2, size, size)
  }
  c.restore()

  // Border ring
  c.beginPath()
  c.arc(cx, cy, size / 2, 0, Math.PI * 2)
  c.strokeStyle = `rgba(${pr},${pg},${pb},${0.6 + frame.bands.bass * 0.4})`
  c.lineWidth = 3
  c.stroke()
}

const renderers: Record<LegacyVisualizerPreset, (ctx: RenderContext) => void> = {
  circular: renderCircular,
  waveform: renderWaveform,
  bars: renderBars,
  particles: renderParticles,
  'album-pulse': renderAlbumPulse,
}

export function renderPreset(
  preset: LegacyVisualizerPreset,
  context: RenderContext,
) {
  const fn = renderers[preset]
  if (fn) fn(context)
}
