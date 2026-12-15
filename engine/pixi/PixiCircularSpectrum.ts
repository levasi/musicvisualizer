import { Circle, Container, Graphics, type FederatedPointerEvent } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import type { AudioReactiveState, VisualizerSettings } from '~/types/visualizer'
import { EXPORT_RESOLUTION_SHORT_SIDE } from '~/types/export'
import { DEFAULT_CIRCULAR_SPECTRUM, type CircularSpectrumSettings } from '~/types/visualizer'
import { hexToRgb } from '~/features/audio/frequencyBands'
import { clampSpectrumBandPass, hzToBin } from '~/features/audio/frequencySpectrum'
import { safeGraphicsClear } from '~/utils/pixiGraphics'

export interface CircularSpectrumTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
}

export interface FftAnalysisContext {
  sampleRate: number
  fftSize: number
}

function sampleBarValues(
  frequencyData: Uint8Array | null,
  barCount: number,
  sensitivity: number,
  elapsed: number,
  highPassHz: number,
  lowPassHz: number,
  analysis: FftAnalysisContext | null,
  reuse?: Float32Array,
): Float32Array {
  const values =
    reuse && reuse.length === barCount ? reuse : new Float32Array(barCount)

  if (
    frequencyData
    && frequencyData.length > 0
    && analysis
    && Number.isFinite(analysis.sampleRate)
    && Number.isFinite(analysis.fftSize)
    && analysis.fftSize > 0
  ) {
    const { highPassHz: minHz, lowPassHz: maxHz } = clampSpectrumBandPass(
      highPassHz,
      lowPassHz,
    )
    const { sampleRate, fftSize } = analysis
    const ratio = maxHz / minHz

    for (let i = 0; i < barCount; i++) {
      const hz0 = minHz * ratio ** (i / barCount)
      const hz1 = minHz * ratio ** ((i + 1) / barCount)
      const b0 = hzToBin(hz0, sampleRate, fftSize)
      const b1 = hzToBin(hz1, sampleRate, fftSize)
      let peak = 0
      for (let b = b0; b <= b1; b++) {
        peak = Math.max(peak, (frequencyData[b] ?? 0) / 255)
      }
      values[i] = Math.min(1, peak * sensitivity)
    }
    return values
  }

  for (let i = 0; i < barCount; i++) {
    const phase = elapsed * 1.4 + i * 0.22
    const wave = (Math.sin(phase) + Math.sin(phase * 0.47 + 1.2)) * 0.5
    values[i] = 0.18 + Math.max(0, wave) * 0.35
  }
  return values
}

function neumorphicBarColor(value: number, tint?: { r: number; g: number; b: number }) {
  const lift = Math.round(value * 40)
  const gray = Math.min(255, 0x9a + lift)
  if (!tint) {
    const g = Math.min(255, 0xa3 + lift - 4)
    const b = Math.min(255, 0xb0 + lift - 8)
    return (gray << 16) | (g << 8) | b
  }
  const mix = 0.28 + value * 0.55
  const r = Math.round(gray * (1 - mix) + tint.r * mix)
  const g = Math.round((gray - 4) * (1 - mix) + tint.g * mix)
  const b = Math.round((gray - 8) * (1 - mix) + tint.b * mix)
  return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b)
}

function concentricLineColor(primaryHex: string): number {
  const [r, g, b] = hexToRgb(primaryHex)
  return (r << 16) | (g << 8) | b
}

function concentricRingCount(cfg: CircularSpectrumSettings): number {
  return Math.max(8, Math.min(120, Math.round(cfg.ringCount || 52)))
}

function radialBarRingCount(ringCount: number): number {
  return Math.max(1, Math.min(12, Math.round(ringCount || 1)))
}

type StrokeStyle = Parameters<Graphics['stroke']>[0]

/** Bar width slider is calibrated for 720p; scale stroke with canvas size. */
const CIRCULAR_BAR_WIDTH_REF_SHORT_SIDE = EXPORT_RESOLUTION_SHORT_SIDE['720p']

function scaledCircularBarWidth(barWidth: number, halfMin: number): number {
  return barWidth * (halfMin / CIRCULAR_BAR_WIDTH_REF_SHORT_SIDE)
}

/** Draw disconnected radial segments (one poly stroke per segment for Pixi v8). */
function strokeRadialBars(
  graphics: Graphics,
  segments: Array<{ x1: number; y1: number; x2: number; y2: number }>,
  style: StrokeStyle,
) {
  for (const { x1, y1, x2, y2 } of segments) {
    graphics.poly([x1, y1, x2, y2], false).stroke(style)
  }
}

function drawConcentricRings(
  graphics: Graphics,
  cfg: CircularSpectrumSettings,
  halfMin: number,
  values: Float32Array,
  lineColor: number,
  sensitivity: number,
  barWidth: number,
) {
  const innerR = cfg.innerRadius * halfMin
  const band = cfg.maxBarLength * halfMin * 2.4
  const ringCount = concentricRingCount(cfg)
  const lineW = Math.max(0.35, barWidth * 0.2)

  let audioAvg = 0
  for (let i = 0; i < values.length; i++) audioAvg += values[i]!
  audioAvg /= values.length
  const pulse = audioAvg * audioAvg * 0.03 * sensitivity

  for (let ring = 0; ring < ringCount; ring++) {
    const ringT = ring / Math.max(1, ringCount - 1)
    const r = (innerR + ringT * band) * (1 + pulse)

    graphics.beginPath()
    graphics.circle(0, 0, r)
    graphics.stroke({
      width: lineW,
      color: lineColor,
      alpha: cfg.opacity,
      cap: 'round',
      join: 'round',
    })
  }
}

function drawNeumorphicBars(
  graphics: Graphics,
  innerR: number,
  maxLen: number,
  barCount: number,
  barWidth: number,
  values: Float32Array,
  ringCount: number,
  tint?: { r: number; g: number; b: number },
) {
  const rings = radialBarRingCount(ringCount)

  const drawRingBars = (ringInnerR: number, ringMaxLen: number, shadowOffset: number) => {
    const shadowSegments: Array<{ x1: number; y1: number; x2: number; y2: number }> = []
    const mainSegments: Array<{ x1: number; y1: number; x2: number; y2: number }> = []

    for (let i = 0; i < barCount; i++) {
      const value = values[i]!
      const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      const len = Math.max(2, value * ringMaxLen)

      shadowSegments.push({
        x1: cos * ringInnerR + shadowOffset,
        y1: sin * ringInnerR + shadowOffset,
        x2: cos * (ringInnerR + len) + shadowOffset,
        y2: sin * (ringInnerR + len) + shadowOffset,
      })
      mainSegments.push({
        x1: cos * ringInnerR,
        y1: sin * ringInnerR,
        x2: cos * (ringInnerR + len),
        y2: sin * (ringInnerR + len),
      })
    }

    strokeRadialBars(graphics, shadowSegments, {
      width: barWidth + 0.5,
      color: 0x7a8494,
      alpha: 0.35,
      cap: 'round',
    })

    for (let i = 0; i < barCount; i++) {
      const value = values[i]!
      const segment = mainSegments[i]!
      strokeRadialBars(graphics, [segment], {
        width: barWidth,
        color: neumorphicBarColor(value, tint),
        cap: 'round',
      })
    }
  }

  if (rings === 1) {
    drawRingBars(innerR, maxLen, 1)
    return
  }

  const bandDepth = maxLen * 0.92
  const slice = bandDepth / rings

  for (let ring = 0; ring < rings; ring++) {
    const ringInnerR = innerR + ring * slice * 0.82
    const ringMaxLen = Math.max(2, slice * 1.05)
    drawRingBars(ringInnerR, ringMaxLen, 1)
  }
}

function drawGlowBars(
  graphics: Graphics,
  innerR: number,
  maxLen: number,
  barCount: number,
  barWidth: number,
  values: Float32Array,
  ringCount: number,
  pr: number,
  pg: number,
  pb: number,
  sr: number,
  sg: number,
  sb: number,
) {
  const rings = radialBarRingCount(ringCount)

  const drawRingBars = (ringInnerR: number, ringMaxLen: number) => {
    for (let i = 0; i < barCount; i++) {
      const value = values[i]!
      const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      const len = Math.max(2, value * ringMaxLen)
      const t = i / barCount
      const r = Math.round(pr + (sr - pr) * t)
      const g = Math.round(pg + (sg - pg) * t)
      const b = Math.round(pb + (sb - pb) * t)
      const color = (r << 16) | (g << 8) | b
      strokeRadialBars(
        graphics,
        [
          {
            x1: cos * ringInnerR,
            y1: sin * ringInnerR,
            x2: cos * (ringInnerR + len),
            y2: sin * (ringInnerR + len),
          },
        ],
        { width: barWidth, color, alpha: 0.85, cap: 'round' },
      )
    }
  }

  if (rings === 1) {
    drawRingBars(innerR, maxLen)
    return
  }

  const bandDepth = maxLen * 0.92
  const slice = bandDepth / rings

  for (let ring = 0; ring < rings; ring++) {
    const ringInnerR = innerR + ring * slice * 0.82
    const ringMaxLen = Math.max(2, slice * 1.05)
    drawRingBars(ringInnerR, ringMaxLen)
  }
}

/**
 * Radial frequency bars or procedural concentric rings for Pixi layer compositor.
 */
export class PixiCircularSpectrum {
  private readonly container: Container
  private readonly graphics: Graphics
  private rotationDeg = 0
  private disposed = false
  private barValues: Float32Array | null = null
  private pointerDownHandler?: (event: FederatedPointerEvent) => void
  private selectionEnabled = false
  private selected = false
  private hitRadius = 48
  private selectionBounds = { x: 0, y: 0, width: 0, height: 0 }

  constructor(parent: Container) {
    this.container = new Container()
    this.graphics = new Graphics()
    this.container.addChild(this.graphics)
    parent.addChild(this.container)
    this.container.visible = false
  }

  update(
    settings: VisualizerSettings,
    size: EngineSize,
    elapsed: number,
    dt: number,
    frequencyData: Uint8Array | null,
    audio: AudioReactiveState,
    transform?: Partial<CircularSpectrumTransform>,
    analysis?: FftAnalysisContext | null,
  ) {
    const cfg: CircularSpectrumSettings = settings.circularSpectrum ?? DEFAULT_CIRCULAR_SPECTRUM
    const mergedTransform: CircularSpectrumTransform = {
      offsetX: transform?.offsetX ?? 0,
      offsetY: transform?.offsetY ?? 0,
      scale: transform?.scale ?? 1,
      rotation: transform?.rotation ?? 0,
      opacity: transform?.opacity ?? cfg.opacity,
      zIndex: transform?.zIndex ?? cfg.zIndex,
    }
    this.render(
      cfg,
      settings,
      size,
      elapsed,
      dt,
      frequencyData,
      analysis ?? null,
      mergedTransform,
    )
  }

  /** Render with an explicit spectrum config (used by circularBars layers). */
  updateConfig(
    cfg: CircularSpectrumSettings,
    settings: VisualizerSettings,
    size: EngineSize,
    elapsed: number,
    dt: number,
    frequencyData: Uint8Array | null,
    analysis: FftAnalysisContext | null,
    transform: CircularSpectrumTransform,
  ) {
    this.render(cfg, settings, size, elapsed, dt, frequencyData, analysis, transform)
  }

  private render(
    cfg: CircularSpectrumSettings,
    settings: VisualizerSettings,
    size: EngineSize,
    elapsed: number,
    dt: number,
    frequencyData: Uint8Array | null,
    analysis: FftAnalysisContext | null,
    transform: CircularSpectrumTransform,
  ) {
    if (this.disposed) return
    if (!cfg.enabled) {
      this.container.visible = false
      return
    }

    try {
      this.container.visible = true
      this.container.zIndex = transform.zIndex
      this.rotationDeg += cfg.rotationSpeed * dt

      const cx = size.width / 2 + transform.offsetX * size.width * 0.5
      const cy = size.height / 2 + transform.offsetY * size.height * 0.5
      const halfMin = Math.min(size.width, size.height)
      const innerR = cfg.innerRadius * halfMin
      const maxLen = cfg.maxBarLength * halfMin
      const barCount = cfg.barCount
      const scaledBarWidth = scaledCircularBarWidth(cfg.barWidth, halfMin)
      const bandPass = clampSpectrumBandPass(
        cfg.highPassHz ?? DEFAULT_CIRCULAR_SPECTRUM.highPassHz,
        cfg.lowPassHz ?? DEFAULT_CIRCULAR_SPECTRUM.lowPassHz,
      )
      const values = sampleBarValues(
        frequencyData,
        barCount,
        settings.sensitivity,
        elapsed,
        bandPass.highPassHz,
        bandPass.lowPassHz,
        analysis,
        this.barValues && this.barValues.length === barCount ? this.barValues : undefined,
      )
      this.barValues = values

      if (!safeGraphicsClear(this.graphics)) {
        this.container.visible = false
        return
      }
      this.container.position.set(cx, cy)
      this.container.scale.set(
        transform.scale * (transform.scaleX ?? 1),
        transform.scale * (transform.scaleY ?? 1),
      )
      this.container.rotation =
        ((transform.rotation + this.rotationDeg) * Math.PI) / 180
      this.graphics.alpha = Math.min(1, transform.opacity)

      this.updateSelectionBounds(cx, cy, cfg, size, transform, scaledBarWidth)

      const [pr, pg, pb] = hexToRgb(cfg.primaryColor ?? settings.primaryColor)
      const [sr, sg, sb] = hexToRgb(cfg.secondaryColor ?? settings.secondaryColor)

      if (cfg.style === 'concentric') {
        this.graphics.alpha = 1
        drawConcentricRings(
          this.graphics,
          cfg,
          halfMin,
          values,
          concentricLineColor(settings.primaryColor),
          settings.sensitivity,
          scaledBarWidth,
        )
      } else if (cfg.style === 'neumorphic') {
        drawNeumorphicBars(
          this.graphics,
          innerR,
          maxLen,
          barCount,
          scaledBarWidth,
          values,
          cfg.ringCount,
          { r: pr, g: pg, b: pb },
        )
      } else {
        drawGlowBars(
          this.graphics,
          innerR,
          maxLen,
          barCount,
          scaledBarWidth,
          values,
          cfg.ringCount,
          pr,
          pg,
          pb,
          sr,
          sg,
          sb,
        )
      }
    } catch {
      this.container.visible = false
    }
  }

  getContainer(): Container {
    return this.container
  }

  containsTarget(node: Container | null): boolean {
    if (!node) return false
    let current: Container | null = node
    while (current) {
      if (current === this.container || current === this.graphics) return true
      if (current === this.container.parent) break
      current = current.parent
    }
    return false
  }

  getBoundsRect() {
    return { ...this.selectionBounds }
  }

  setSelectionInteractivity(
    enabled: boolean,
    selected: boolean,
    onPointerDown?: (event: FederatedPointerEvent) => void,
    locked = false,
  ) {
    this.selectionEnabled = enabled
    this.selected = selected

    if (this.pointerDownHandler) {
      this.container.off('pointerdown', this.pointerDownHandler)
      this.pointerDownHandler = undefined
    }

    if (!enabled || !onPointerDown) {
      this.container.eventMode = 'none'
      this.container.cursor = 'default'
      this.container.hitArea = null
      return
    }

    this.pointerDownHandler = onPointerDown
    this.container.on('pointerdown', this.pointerDownHandler)
    this.container.eventMode = 'static'
    this.container.cursor = locked || !selected ? 'pointer' : 'move'
    this.container.hitArea = new Circle(0, 0, this.hitRadius)
  }

  private updateSelectionBounds(
    cx: number,
    cy: number,
    cfg: CircularSpectrumSettings,
    size: EngineSize,
    transform: CircularSpectrumTransform,
    scaledBarWidth: number,
  ) {
    const halfMin = Math.min(size.width, size.height) * transform.scale
    const layoutOuter =
      cfg.style === 'concentric'
        ? (cfg.innerRadius + cfg.maxBarLength * 2.4) * halfMin
        : (cfg.innerRadius + cfg.maxBarLength) * halfMin
    const outerR = Math.max(24, layoutOuter + scaledBarWidth * 0.5)
    const scaleX = Math.abs(transform.scaleX ?? 1)
    const scaleY = Math.abs(transform.scaleY ?? 1)
    this.hitRadius = outerR * Math.max(scaleX, scaleY)
    this.selectionBounds = {
      x: cx - outerR * scaleX,
      y: cy - outerR * scaleY,
      width: outerR * 2 * scaleX,
      height: outerR * 2 * scaleY,
    }
    if (this.selectionEnabled) {
      this.container.hitArea = new Circle(0, 0, this.hitRadius)
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.container.visible = false
    try {
      this.container.removeChild(this.graphics)
      this.graphics.destroy()
      this.container.destroy()
    } catch {
      /* teardown race */
    }
  }
}
