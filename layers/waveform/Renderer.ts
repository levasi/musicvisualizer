import { Container, Graphics, Rectangle, type FederatedPointerEvent } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import {
  WAVEFORM_RIBBON_HEIGHT,
  clampWaveformParam,
  type WaveformLayer,
  type WaveformStyle,
} from '@/layers/waveform/model'
import { hexToRgb } from '~/features/audio/frequencyBands'
import {
  SPECTRUM_MAX_HZ,
  SPECTRUM_MIN_HZ,
  clampSpectrumBandPass,
  hzToBin,
} from '~/features/audio/frequencySpectrum'
import { safeGraphicsClear } from '~/utils/pixiGraphics'

export interface WaveformTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
}

export interface WaveformFftContext {
  sampleRate: number
  fftSize: number
}

const MAX_DRAW_POINTS = 512
/** Keep a readable density without looking like a jagged FFT dump. */
const MIN_DRAW_POINTS = 96
/** Extra Catmull-Rom samples between waveform points for soft curves. */
const PATH_SUBDIVISIONS = 3

/**
 * Sample FFT bins once across the ribbon: left = low Hz, right = high Hz.
 * Log-spaced buckets match musical pitch spacing and avoid a repeating oscilloscope.
 */
function sampleWavePoints(
  frequencyData: Uint8Array | null,
  pointCount: number,
  amplitude: number,
  sensitivity: number,
  elapsed: number,
  analysis: WaveformFftContext | null,
  reuse?: Float32Array,
): Float32Array {
  const values =
    reuse && reuse.length === pointCount ? reuse : new Float32Array(pointCount)

  if (
    frequencyData
    && frequencyData.length > 0
    && analysis
    && Number.isFinite(analysis.sampleRate)
    && Number.isFinite(analysis.fftSize)
    && analysis.fftSize > 0
  ) {
    const { highPassHz: minHz, lowPassHz: maxHz } = clampSpectrumBandPass(
      SPECTRUM_MIN_HZ,
      SPECTRUM_MAX_HZ,
    )
    const { sampleRate, fftSize } = analysis
    const ratio = maxHz / minHz
    const gain = Math.max(0.15, sensitivity)

    for (let i = 0; i < pointCount; i++) {
      const hz0 = minHz * ratio ** (i / pointCount)
      const hz1 = minHz * ratio ** ((i + 1) / pointCount)
      const b0 = hzToBin(hz0, sampleRate, fftSize)
      const b1 = hzToBin(hz1, sampleRate, fftSize)
      let peak = 0
      let sum = 0
      let count = 0
      for (let b = b0; b <= b1; b++) {
        const v = (frequencyData[b] ?? 0) / 255
        if (v > peak) peak = v
        sum += v
        count++
      }
      const avg = count > 0 ? sum / count : 0
      // Peak for punch, average so sustained tones still fill the curve.
      const mag = Math.min(1, (avg * 0.45 + peak * 0.55) * gain)
      // Mild lift so quieter bands stay readable without flattening drops.
      values[i] = Math.pow(mag, 0.82) * amplitude
    }
    return values
  }

  // Idle breath — soft spectrum-shaped ridge, not a repeating sine
  for (let i = 0; i < pointCount; i++) {
    const t = pointCount === 1 ? 0 : i / (pointCount - 1)
    const envelope = Math.exp(-Math.pow((t - 0.28) / 0.42, 2)) * 0.55
      + Math.exp(-Math.pow((t - 0.62) / 0.28, 2)) * 0.28
    const shimmer =
      0.55
      + 0.25 * Math.sin(elapsed * 1.1 + t * Math.PI * 1.4)
      + 0.12 * Math.sin(elapsed * 2.4 + t * 6.2)
    values[i] = envelope * shimmer * 0.14 * Math.max(0.35, amplitude)
  }
  return values
}

function smoothToward(
  current: Float32Array,
  target: Float32Array,
  amount: number,
): void {
  const a = Math.min(1, Math.max(0, amount))
  if (a >= 0.999) {
    current.set(target)
    return
  }
  const keep = 1 - a
  for (let i = 0; i < current.length; i++) {
    current[i] = (current[i] ?? 0) * keep + (target[i] ?? 0) * a
  }
}

/** In-place 5-tap spatial blur — kills zipper noise between neighboring samples. */
function spatialSmooth(values: Float32Array, scratch: Float32Array): void {
  const n = values.length
  if (n < 3) return
  if (scratch.length !== n) return
  scratch[0] = values[0]! * 0.5 + values[1]! * 0.5
  scratch[n - 1] = values[n - 1]! * 0.5 + values[n - 2]! * 0.5
  for (let i = 1; i < n - 1; i++) {
    const a = values[i - 1]!
    const b = values[i]!
    const c = values[i + 1]!
    const d = i > 1 ? values[i - 2]! : a
    const e = i < n - 2 ? values[i + 2]! : c
    scratch[i] = d * 0.06 + a * 0.22 + b * 0.44 + c * 0.22 + e * 0.06
  }
  values.set(scratch)
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return (
    0.5
    * (
      2 * p1
      + (-p0 + p2) * t
      + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
      + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    )
  )
}

/** Densify a polyline with Catmull-Rom so fills/strokes read as soft curves. */
function subdividePolyline(pts: number[], subdivisions = PATH_SUBDIVISIONS): number[] {
  const pointCount = pts.length / 2
  if (pointCount < 2 || subdivisions <= 1) return pts

  const out: number[] = []
  for (let i = 0; i < pointCount - 1; i++) {
    const i0 = Math.max(0, i - 1)
    const i1 = i
    const i2 = i + 1
    const i3 = Math.min(pointCount - 1, i + 2)
    const x0 = pts[i0 * 2]!
    const y0 = pts[i0 * 2 + 1]!
    const x1 = pts[i1 * 2]!
    const y1 = pts[i1 * 2 + 1]!
    const x2 = pts[i2 * 2]!
    const y2 = pts[i2 * 2 + 1]!
    const x3 = pts[i3 * 2]!
    const y3 = pts[i3 * 2 + 1]!

    for (let s = 0; s < subdivisions; s++) {
      const t = s / subdivisions
      out.push(catmullRom(x0, x1, x2, x3, t), catmullRom(y0, y1, y2, y3, t))
    }
  }
  out.push(pts[(pointCount - 1) * 2]!, pts[(pointCount - 1) * 2 + 1]!)
  return out
}

/**
 * Horizontal frequency ribbon for waveform layers — low Hz left, high Hz right.
 */
export class PixiWaveformRenderer {
  private readonly root: Container
  private readonly container: Container
  private readonly glowGraphics: Graphics
  private readonly graphics: Graphics
  private selectionBounds = { x: 0, y: 0, width: 1, height: 1 }
  private sampleReuse: Float32Array | null = null
  private smoothReuse: Float32Array | null = null
  private spatialScratch: Float32Array | null = null
  private pointerDownHandler?: (event: FederatedPointerEvent) => void
  private interactionEnabled = false

  constructor(root: Container) {
    this.root = root
    this.container = new Container()
    this.container.eventMode = 'none'
    this.glowGraphics = new Graphics()
    this.graphics = new Graphics()
    // Drawn geometry must not steal hits from the container hitArea.
    this.glowGraphics.eventMode = 'none'
    this.graphics.eventMode = 'none'
    this.container.addChild(this.glowGraphics)
    this.container.addChild(this.graphics)
    this.root.addChild(this.container)
  }

  update(
    layer: WaveformLayer,
    size: EngineSize,
    frequencyData: Uint8Array | null,
    elapsed: number,
    transform: WaveformTransform,
    analysis: WaveformFftContext | null = null,
    sensitivity = 1,
  ) {
    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)
    const halfW = viewW * 0.5
    const halfH = viewH * 0.5

    const ribbonW = Math.max(8, viewW * layer.width * transform.scale * (transform.scaleX ?? 1))
    const heightFrac =
      layer.style === 'bars'
        ? clampWaveformParam('barHeight', layer.barHeight)
        : WAVEFORM_RIBBON_HEIGHT
    const ribbonH = Math.max(8, viewH * heightFrac * transform.scale * (transform.scaleY ?? 1))
    const cx = halfW + transform.offsetX * halfW
    const cy = halfH + transform.offsetY * halfH

    // Fixed stroke for line/filled/mirror/ridge — thickness is no longer a user param.
    const strokeW = Math.max(1.5, Math.min(3.5, Math.min(viewW, viewH) * 0.006))
    const barCount = clampWaveformParam('barCount', layer.barCount)

    const pointCount = Math.min(
      MAX_DRAW_POINTS,
      Math.max(MIN_DRAW_POINTS, Math.round(ribbonW / 2)),
    )
    const raw = sampleWavePoints(
      frequencyData,
      pointCount,
      clampWaveformParam('amplitude', layer.amplitude),
      sensitivity,
      elapsed,
      analysis,
      this.sampleReuse ?? undefined,
    )
    this.sampleReuse = raw

    if (!this.smoothReuse || this.smoothReuse.length !== pointCount) {
      this.smoothReuse = new Float32Array(raw)
      this.spatialScratch = new Float32Array(pointCount)
    } else {
      // Speed = how fast we chase live audio; smoothing damps chatter.
      const speed = clampWaveformParam('speed', layer.speed)
      const smoothing = clampWaveformParam('smoothing', layer.smoothing)
      // Faster follow so spectrum hits read as music, not lag.
      const follow = (0.1 + speed * 3.4) * (1 - smoothing * 0.72)
      smoothToward(this.smoothReuse, raw, Math.max(0.04, Math.min(0.85, follow)))
    }
    if (!this.spatialScratch || this.spatialScratch.length !== pointCount) {
      this.spatialScratch = new Float32Array(pointCount)
    }
    spatialSmooth(this.smoothReuse, this.spatialScratch)
    const values = this.smoothReuse

    if (!safeGraphicsClear(this.glowGraphics) || !safeGraphicsClear(this.graphics)) {
      this.container.visible = false
      return
    }

    this.container.visible = true
    this.container.zIndex = transform.zIndex
    this.container.position.set(cx, cy)
    this.container.rotation = (transform.rotation * Math.PI) / 180
    this.glowGraphics.alpha = Math.min(1, transform.opacity)
    this.graphics.alpha = Math.min(1, transform.opacity)

    const [pr, pg, pb] = hexToRgb(layer.primaryColor)
    const [sr, sg, sb] = hexToRgb(layer.secondaryColor)
    const primary = (pr << 16) | (pg << 8) | pb
    const secondary = (sr << 16) | (sg << 8) | sb

    drawWaveform(
      this.glowGraphics,
      this.graphics,
      values,
      ribbonW,
      ribbonH,
      layer.style,
      primary,
      secondary,
      strokeW,
      barCount,
    )

    this.selectionBounds = {
      x: cx - ribbonW / 2,
      y: cy - ribbonH / 2,
      width: ribbonW,
      height: ribbonH,
    }
    this.syncHitArea(ribbonW, ribbonH)
  }

  private syncHitArea(width: number, height: number) {
    if (!this.interactionEnabled) {
      this.container.hitArea = null
      return
    }
    this.container.hitArea = new Rectangle(-width / 2, -height / 2, width, height)
  }

  setPointerDownHandler(handler: ((event: FederatedPointerEvent) => void) | null) {
    if (this.pointerDownHandler) {
      this.container.off('pointerdown', this.pointerDownHandler)
      this.pointerDownHandler = undefined
    }

    if (!handler) {
      this.interactionEnabled = false
      this.container.eventMode = 'none'
      this.container.interactiveChildren = true
      this.container.cursor = 'default'
      this.container.hitArea = null
      return
    }

    this.interactionEnabled = true
    this.pointerDownHandler = handler
    this.container.on('pointerdown', handler)
    this.container.eventMode = 'static'
    // Skip drawn stroke/fill hit tests — use the ribbon rect only.
    this.container.interactiveChildren = false
    this.container.cursor = 'move'
    const { width, height } = this.selectionBounds
    if (width > 0 && height > 0) {
      this.syncHitArea(width, height)
    }
  }

  getContainer(): Container {
    return this.container
  }

  containsTarget(node: Container | null): boolean {
    if (!node) return false
    let current: Container | null = node
    while (current) {
      if (
        current === this.container
        || current === this.graphics
        || current === this.glowGraphics
      ) {
        return true
      }
      if (current === this.container.parent) break
      current = current.parent
    }
    return false
  }

  getBoundsRect() {
    return { ...this.selectionBounds }
  }

  dispose() {
    this.setPointerDownHandler(null)
    try {
      this.root.removeChild(this.container)
    } catch {
      /* already detached */
    }
    this.container.destroy({ children: true })
  }
}

function buildCenteredPath(
  values: Float32Array,
  width: number,
  height: number,
): number[] {
  const n = values.length
  const left = -width / 2
  const halfH = height / 2
  const pts: number[] = []
  for (let i = 0; i < n; i++) {
    const x = left + (i / (n - 1)) * width
    const y = Math.max(-halfH, Math.min(halfH, -values[i]! * halfH))
    pts.push(x, y)
  }
  return subdividePolyline(pts)
}

/**
 * Draw a horizontal waveform polyline at an exact vertical thickness.
 * Waveform paths are always x-monotonic, so a pure ±Y ribbon is exact —
 * Pixi `.stroke()` and normal-based strips both collapse / look thin above ~12px.
 */
function strokePath(graphics: Graphics, pts: number[], width: number, color: number, alpha = 1) {
  if (pts.length < 4 || width <= 0) return

  const half = width * 0.5
  const top: number[] = []
  const bottom: number[] = []
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i]!
    const y = pts[i + 1]!
    top.push(x, y - half)
    bottom.push(x, y + half)
  }
  const poly = top.slice()
  for (let i = bottom.length - 2; i >= 0; i -= 2) {
    poly.push(bottom[i]!, bottom[i + 1]!)
  }
  graphics.poly(poly, true).fill({ color, alpha })
  graphics.circle(pts[0]!, pts[1]!, half).fill({ color, alpha })
  graphics.circle(pts[pts.length - 2]!, pts[pts.length - 1]!, half).fill({ color, alpha })
}

function glowWidth(strokeW: number, mul: number): number {
  return strokeW * mul
}

function buildEnvelopePaths(
  values: Float32Array,
  width: number,
  height: number,
): { top: number[]; bottom: number[]; fill: number[] } {
  const n = values.length
  const left = -width / 2
  const halfH = height / 2
  const topRaw: number[] = []
  const bottomRaw: number[] = []
  for (let i = 0; i < n; i++) {
    const x = left + (i / (n - 1)) * width
    // Soft floor so silence still has a thin readable body.
    const mag = Math.max(0.04, Math.min(1, Math.abs(values[i]!)))
    const y = mag * halfH
    topRaw.push(x, -y)
    bottomRaw.push(x, y)
  }
  const top = subdividePolyline(topRaw)
  const bottom = subdividePolyline(bottomRaw)
  const fill = [...top]
  for (let i = bottom.length - 2; i >= 0; i -= 2) {
    fill.push(bottom[i]!, bottom[i + 1]!)
  }
  return { top, bottom, fill }
}

function buildRidgePath(
  values: Float32Array,
  width: number,
  height: number,
): { crest: number[]; fill: number[] } {
  const n = values.length
  const left = -width / 2
  const halfH = height / 2
  const bottom = halfH
  const crestRaw: number[] = []
  for (let i = 0; i < n; i++) {
    const x = left + (i / (n - 1)) * width
    // Absolute envelope rising from the floor — mountain / terrain read
    const mag = Math.max(0.03, Math.min(1, Math.abs(values[i]!)))
    crestRaw.push(x, halfH - mag * height)
  }
  const crest = subdividePolyline(crestRaw)
  const fill = [...crest, left + width, bottom, left, bottom]
  return { crest, fill }
}

function drawBars(
  glow: Graphics,
  graphics: Graphics,
  values: Float32Array,
  width: number,
  height: number,
  primary: number,
  secondary: number,
  barCount: number,
) {
  const n = values.length
  const left = -width / 2
  // Grow from the ribbon floor so barHeight is the max bar length (fills the bounds).
  const bottom = height / 2
  const count = Math.max(2, Math.min(n, Math.round(barCount)))
  const step = n / count
  const gap = Math.max(0.5, (width / count) * 0.18)
  const barW = Math.max(1, width / count - gap)
  const minH = Math.max(1, height * 0.04)

  for (let b = 0; b < count; b++) {
    const sampleIndex = Math.min(n - 1, Math.floor(b * step + step * 0.5))
    const prev = values[Math.max(0, sampleIndex - 1)] ?? 0
    const mid = values[sampleIndex] ?? 0
    const next = values[Math.min(n - 1, sampleIndex + 1)] ?? 0
    // Neighbor blend softens per-bar flicker without killing the pulse.
    const v = prev * 0.2 + mid * 0.6 + next * 0.2
    const x = left + ((b + 0.5) / count) * width
    const h = Math.max(minH, Math.min(height, Math.abs(v) * height))
    const y = bottom - h
    const radius = Math.min(barW * 0.35, 4)
    glow
      .roundRect(x - barW / 2 - 1, y - 1, barW + 2, h + 2, radius + 1)
      .fill({ color: secondary, alpha: 0.14 })
    graphics
      .roundRect(x - barW / 2, y, barW, h, radius)
      .fill({ color: primary, alpha: 0.92 })
  }
}

function drawDots(
  glow: Graphics,
  graphics: Graphics,
  values: Float32Array,
  width: number,
  height: number,
  primary: number,
  secondary: number,
) {
  const n = values.length
  const left = -width / 2
  const halfH = height / 2
  const radius = Math.max(1.5, Math.min(4, width / 80))
  // Thin out on wide ribbons so dots don't fuse into a smear
  const stride = Math.max(1, Math.round(n / Math.min(n, Math.max(32, width / (radius * 3)))))

  for (let i = 0; i < n; i += stride) {
    const x = left + (i / (n - 1)) * width
    const y = Math.max(-halfH, Math.min(halfH, -values[i]! * halfH))
    glow.circle(x, y, radius * 2.4).fill({ color: secondary, alpha: 0.18 })
    graphics.circle(x, y, radius).fill({ color: primary, alpha: 0.95 })
  }
}

function drawWaveform(
  glow: Graphics,
  graphics: Graphics,
  values: Float32Array,
  width: number,
  height: number,
  style: WaveformStyle,
  primary: number,
  secondary: number,
  strokeW: number,
  barCount: number,
) {
  const n = values.length
  if (n < 2) return

  if (style === 'mirror') {
    const { top, bottom, fill } = buildEnvelopePaths(values, width, height)
    graphics.poly(fill, true).fill({ color: secondary, alpha: 0.32 })
    strokePath(glow, top, glowWidth(strokeW, 3.2), primary, 0.16)
    strokePath(glow, bottom, glowWidth(strokeW, 3.2), primary, 0.16)
    strokePath(graphics, top, strokeW, primary)
    strokePath(graphics, bottom, strokeW, primary)
    return
  }

  if (style === 'filled') {
    const { top, bottom, fill } = buildEnvelopePaths(values, width, height)
    graphics.poly(fill, true).fill({ color: secondary, alpha: 0.5 })
    const inner = buildEnvelopePaths(
      Float32Array.from(values, (v) => v * 0.55),
      width,
      height,
    )
    graphics.poly(inner.fill, true).fill({ color: primary, alpha: 0.12 })
    strokePath(glow, top, glowWidth(strokeW, 2.6), secondary, 0.14)
    strokePath(glow, bottom, glowWidth(strokeW, 2.6), secondary, 0.14)
    strokePath(graphics, top, Math.max(1, strokeW * 0.85), primary, 0.9)
    strokePath(graphics, bottom, Math.max(1, strokeW * 0.85), primary, 0.9)
    return
  }

  if (style === 'bars') {
    drawBars(glow, graphics, values, width, height, primary, secondary, barCount)
    return
  }

  if (style === 'dots') {
    drawDots(glow, graphics, values, width, height, primary, secondary)
    return
  }

  if (style === 'ridge') {
    const { crest, fill } = buildRidgePath(values, width, height)
    graphics.poly(fill, true).fill({ color: secondary, alpha: 0.55 })
    strokePath(glow, crest, glowWidth(strokeW, 3.2), secondary, 0.18)
    strokePath(graphics, crest, Math.max(1, strokeW * 0.9), primary, 0.95)
    return
  }

  const pts = buildCenteredPath(values, width, height)
  strokePath(glow, pts, glowWidth(strokeW, 3.4), primary, 0.2)
  strokePath(glow, pts, glowWidth(strokeW, 1.8), primary, 0.28)
  strokePath(graphics, pts, strokeW, primary)
}
