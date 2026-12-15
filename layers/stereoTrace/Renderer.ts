import { Container, Graphics, type FederatedPointerEvent } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import {
  clampStereoTraceParam,
  type StereoTraceLayer,
} from '@/layers/stereoTrace/model'
import { hexToRgb } from '~/features/audio/frequencyBands'
import { safeGraphicsClear } from '~/utils/pixiGraphics'

export interface StereoTraceTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
}

const MAX_DRAW_POINTS = 384
const MIN_DRAW_POINTS = 64
const MAX_TRAIL_FRAMES = 18

function byteToSigned(v: number): number {
  return (v / 255 - 0.5) * 2
}

function sampleStereoPoints(
  left: Uint8Array | null,
  right: Uint8Array | null,
  pointCount: number,
  amplitude: number,
  elapsed: number,
  reuse?: Float32Array,
): Float32Array {
  const values =
    reuse && reuse.length === pointCount * 2 ? reuse : new Float32Array(pointCount * 2)

  const hasLeft = !!(left && left.length > 1)
  const hasRight = !!(right && right.length > 1)

  if (!hasLeft && !hasRight) {
    for (let i = 0; i < pointCount; i++) {
      const t = pointCount === 1 ? 0 : i / (pointCount - 1)
      const a = t * Math.PI * 2 + elapsed * 0.7
      values[i * 2] = Math.cos(a) * 0.08 * Math.max(0.35, amplitude)
      values[i * 2 + 1] = Math.sin(a * 1.03) * 0.08 * Math.max(0.35, amplitude)
    }
    return values
  }

  const lBuf = left!
  const rBuf = hasRight ? right! : left!
  const len = Math.min(lBuf.length, rBuf.length)
  const gain = Math.max(0.05, amplitude)

  for (let i = 0; i < pointCount; i++) {
    const t = pointCount === 1 ? 0 : i / (pointCount - 1)
    const idx = Math.min(len - 1, Math.floor(t * (len - 1)))
    values[i * 2] = byteToSigned(lBuf[idx] ?? 128) * gain
    values[i * 2 + 1] = byteToSigned(rBuf[idx] ?? 128) * gain
  }
  return values
}

function smoothToward(current: Float32Array, target: Float32Array, amount: number): void {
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

/**
 * Stereo XY scope — left channel drives X, right drives Y.
 * Mono / identical channels collapse toward a thin diagonal.
 */
export class PixiStereoTraceRenderer {
  private readonly root: Container
  private readonly container: Container
  private readonly trailGraphics: Graphics
  private readonly glowGraphics: Graphics
  private readonly graphics: Graphics
  private hitArea: Graphics | null = null
  private selectionBounds = { x: 0, y: 0, width: 1, height: 1 }
  private sampleReuse: Float32Array | null = null
  private smoothReuse: Float32Array | null = null
  private trailHistory: Float32Array[] = []
  private pointerDownHandler?: (event: FederatedPointerEvent) => void

  constructor(root: Container) {
    this.root = root
    this.container = new Container()
    this.trailGraphics = new Graphics()
    this.glowGraphics = new Graphics()
    this.graphics = new Graphics()
    this.container.addChild(this.trailGraphics)
    this.container.addChild(this.glowGraphics)
    this.container.addChild(this.graphics)
    this.root.addChild(this.container)
  }

  update(
    layer: StereoTraceLayer,
    size: EngineSize,
    leftWaveform: Uint8Array | null,
    rightWaveform: Uint8Array | null,
    elapsed: number,
    transform: StereoTraceTransform,
  ) {
    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)
    const halfW = viewW * 0.5
    const halfH = viewH * 0.5
    const shortEdge = Math.min(viewW, viewH)

    const plotSize = Math.max(
      24,
      shortEdge
        * clampStereoTraceParam('size', layer.size)
        * transform.scale
        * Math.max(transform.scaleX ?? 1, transform.scaleY ?? 1),
    )
    const cx = halfW + transform.offsetX * halfW
    const cy = halfH + transform.offsetY * halfH
    const radius = plotSize * 0.5
    const strokeW = Math.max(1.4, Math.min(3.2, shortEdge * 0.0045))

    const pointCount = Math.min(
      MAX_DRAW_POINTS,
      Math.max(MIN_DRAW_POINTS, Math.round(plotSize / 2.2)),
    )

    const raw = sampleStereoPoints(
      leftWaveform,
      rightWaveform,
      pointCount,
      clampStereoTraceParam('amplitude', layer.amplitude),
      elapsed,
      this.sampleReuse ?? undefined,
    )
    this.sampleReuse = raw

    if (!this.smoothReuse || this.smoothReuse.length !== raw.length) {
      this.smoothReuse = new Float32Array(raw)
    } else {
      const speed = clampStereoTraceParam('speed', layer.speed)
      const smoothing = clampStereoTraceParam('smoothing', layer.smoothing)
      const follow = (0.12 + speed * 3.2) * (1 - smoothing * 0.72)
      smoothToward(this.smoothReuse, raw, Math.max(0.04, Math.min(0.9, follow)))
    }
    const values = this.smoothReuse

    const trailAmount = clampStereoTraceParam('trail', layer.trail)
    const trailFrames = Math.round(trailAmount * MAX_TRAIL_FRAMES)
    if (trailFrames > 0) {
      this.trailHistory.push(Float32Array.from(values))
      while (this.trailHistory.length > trailFrames) this.trailHistory.shift()
    } else {
      this.trailHistory.length = 0
    }

    if (
      !safeGraphicsClear(this.trailGraphics)
      || !safeGraphicsClear(this.glowGraphics)
      || !safeGraphicsClear(this.graphics)
    ) {
      this.container.visible = false
      return
    }

    this.container.visible = true
    this.container.zIndex = transform.zIndex
    this.container.position.set(cx, cy)
    this.container.rotation = (transform.rotation * Math.PI) / 180
    const opacity = Math.min(1, transform.opacity)
    this.trailGraphics.alpha = opacity
    this.glowGraphics.alpha = opacity
    this.graphics.alpha = opacity

    const [pr, pg, pb] = hexToRgb(layer.primaryColor)
    const [sr, sg, sb] = hexToRgb(layer.secondaryColor)
    const primary = (pr << 16) | (pg << 8) | pb
    const secondary = (sr << 16) | (sg << 8) | sb
    const glowAmt = clampStereoTraceParam('glow', layer.glow)

    if (layer.showGraticule) {
      drawGraticule(this.trailGraphics, radius, secondary)
    }

    for (let t = 0; t < this.trailHistory.length; t++) {
      const hist = this.trailHistory[t]!
      const age = (t + 1) / Math.max(1, this.trailHistory.length)
      const alpha = 0.04 + age * 0.18 * trailAmount
      strokeXyPath(this.trailGraphics, hist, radius, strokeW * 0.85, secondary, alpha)
    }

    if (glowAmt > 0.01) {
      strokeXyPath(
        this.glowGraphics,
        values,
        radius,
        strokeW * (2.8 + glowAmt * 2.2),
        secondary,
        0.1 + glowAmt * 0.22,
      )
      strokeXyPath(
        this.glowGraphics,
        values,
        radius,
        strokeW * (1.4 + glowAmt),
        primary,
        0.12 + glowAmt * 0.2,
      )
    }

    strokeXyPath(this.graphics, values, radius, strokeW, primary, 0.95)

    const tipX = values[values.length - 2]! * radius
    const tipY = -values[values.length - 1]! * radius
    if (glowAmt > 0.01) {
      this.glowGraphics
        .circle(tipX, tipY, strokeW * (2.2 + glowAmt * 2))
        .fill({ color: secondary, alpha: 0.2 + glowAmt * 0.35 })
    }
    this.graphics.circle(tipX, tipY, strokeW * 0.9).fill({ color: primary, alpha: 0.95 })

    this.selectionBounds = {
      x: cx - radius,
      y: cy - radius,
      width: plotSize,
      height: plotSize,
    }
    this.syncHitArea(plotSize)
  }

  private syncHitArea(size: number) {
    if (!this.hitArea) {
      this.hitArea = new Graphics()
      this.hitArea.alpha = 0.001
      this.container.addChildAt(this.hitArea, 0)
    }
    if (!safeGraphicsClear(this.hitArea)) return
    this.hitArea.rect(-size / 2, -size / 2, size, size).fill({ color: 0xffffff, alpha: 1 })
    const interactive = Boolean(this.pointerDownHandler)
    this.hitArea.eventMode = interactive ? 'static' : 'none'
    this.hitArea.cursor = interactive ? 'move' : 'default'
  }

  setPointerDownHandler(handler: ((event: FederatedPointerEvent) => void) | null) {
    if (this.pointerDownHandler && this.hitArea) {
      this.hitArea.off('pointerdown', this.pointerDownHandler)
    }
    this.pointerDownHandler = handler ?? undefined
    if (this.hitArea) {
      if (handler) this.hitArea.on('pointerdown', handler)
      this.hitArea.eventMode = handler ? 'static' : 'none'
      this.hitArea.cursor = handler ? 'move' : 'default'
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
        || current === this.trailGraphics
        || current === this.hitArea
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

function strokeXyPath(
  graphics: Graphics,
  values: Float32Array,
  radius: number,
  width: number,
  color: number,
  alpha: number,
) {
  const n = values.length / 2
  if (n < 2 || width <= 0 || alpha <= 0) return

  graphics.moveTo(values[0]! * radius, -values[1]! * radius)
  for (let i = 1; i < n; i++) {
    graphics.lineTo(values[i * 2]! * radius, -values[i * 2 + 1]! * radius)
  }
  graphics.stroke({ width, color, alpha, join: 'round', cap: 'round' })
}

function drawGraticule(graphics: Graphics, radius: number, color: number) {
  const alpha = 0.12
  graphics
    .circle(0, 0, radius)
    .stroke({ width: 1, color, alpha })
  graphics
    .moveTo(-radius, 0)
    .lineTo(radius, 0)
    .moveTo(0, -radius)
    .lineTo(0, radius)
    .stroke({ width: 1, color, alpha: alpha * 0.85 })
  const step = radius / 2
  for (const s of [-step, step]) {
    graphics
      .moveTo(s, -4)
      .lineTo(s, 4)
      .moveTo(-4, s)
      .lineTo(4, s)
      .stroke({ width: 1, color, alpha: alpha * 0.7 })
  }
}
