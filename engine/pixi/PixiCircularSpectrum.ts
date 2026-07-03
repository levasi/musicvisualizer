import { Container, Graphics } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import type { AudioReactiveState, CircularSpectrumSettings, VisualizerSettings } from '~/types/visualizer'
import { DEFAULT_CIRCULAR_SPECTRUM } from '~/types/visualizer'
import { hexToRgb } from '~/utils/frequencyBands'
import { safeGraphicsClear } from '~/utils/pixiGraphics'

function sampleBarValues(
  frequencyData: Uint8Array | null,
  barCount: number,
  sensitivity: number,
  elapsed: number,
  reuse?: Float32Array,
): Float32Array {
  const values =
    reuse && reuse.length === barCount ? reuse : new Float32Array(barCount)

  if (frequencyData && frequencyData.length > 0) {
    const step = frequencyData.length / barCount
    for (let i = 0; i < barCount; i++) {
      const start = Math.floor(i * step)
      const end = Math.max(start + 1, Math.floor((i + 1) * step))
      let sum = 0
      for (let j = start; j < end; j++) {
        sum += frequencyData[j] ?? 0
      }
      const avg = sum / (end - start)
      values[i] = Math.min(1, (avg / 255) * sensitivity)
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

function neumorphicBarColor(value: number): number {
  const lift = Math.round(value * 40)
  const r = Math.min(255, 0x9a + lift)
  const g = Math.min(255, 0xa3 + lift - 4)
  const b = Math.min(255, 0xb0 + lift - 8)
  return (r << 16) | (g << 8) | b
}

function concentricLineColor(primaryHex: string): number {
  const [r, g, b] = hexToRgb(primaryHex)
  return (r << 16) | (g << 8) | b
}

function drawConcentricRings(
  graphics: Graphics,
  cfg: CircularSpectrumSettings,
  halfMin: number,
  values: Float32Array,
  lineColor: number,
  sensitivity: number,
) {
  const innerR = cfg.innerRadius * halfMin
  const band = cfg.maxBarLength * halfMin * 2.4
  const ringCount = Math.max(8, Math.min(120, Math.round(cfg.ringCount || 52)))
  const lineW = Math.max(0.35, cfg.barWidth * 0.2)

  let audioAvg = 0
  for (let i = 0; i < values.length; i++) audioAvg += values[i]!
  audioAvg /= values.length
  const pulse = audioAvg * audioAvg * 0.03 * sensitivity

  for (let ring = 0; ring < ringCount; ring++) {
    const ringT = ring / Math.max(1, ringCount - 1)
    const r = (innerR + ringT * band) * (1 + pulse)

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

/**
 * Radial frequency bars or procedural concentric rings for Pixi layer compositor.
 */
export class PixiCircularSpectrum {
  private readonly container: Container
  private readonly graphics: Graphics
  private rotationDeg = 0
  private disposed = false
  private barValues: Float32Array | null = null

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
    _audio: AudioReactiveState,
  ) {
    if (this.disposed) return
    const cfg: CircularSpectrumSettings = settings.circularSpectrum ?? DEFAULT_CIRCULAR_SPECTRUM
    if (!cfg.enabled) {
      this.container.visible = false
      return
    }

    try {
      this.container.visible = true
      this.container.zIndex = cfg.zIndex
      this.rotationDeg += cfg.rotationSpeed * dt

      const cx = size.width / 2
      const cy = size.height / 2
      const halfMin = Math.min(size.width, size.height)
      const innerR = cfg.innerRadius * halfMin
      const maxLen = cfg.maxBarLength * halfMin
      const barCount = cfg.barCount
      const values = sampleBarValues(
        frequencyData,
        barCount,
        settings.sensitivity,
        elapsed,
        this.barValues && this.barValues.length === barCount ? this.barValues : undefined,
      )
      this.barValues = values

      if (!safeGraphicsClear(this.graphics)) {
        this.container.visible = false
        return
      }
      this.container.position.set(cx, cy)
      this.container.rotation = (this.rotationDeg * Math.PI) / 180
      this.graphics.alpha = cfg.opacity

      const [pr, pg, pb] = hexToRgb(settings.primaryColor)
      const [sr, sg, sb] = hexToRgb(settings.secondaryColor)

      if (cfg.style === 'concentric') {
        this.graphics.alpha = 1
        drawConcentricRings(
          this.graphics,
          cfg,
          halfMin,
          values,
          concentricLineColor(settings.primaryColor),
          settings.sensitivity,
        )
      } else if (cfg.style === 'neumorphic') {
        for (let i = 0; i < barCount; i++) {
          const value = values[i]!
          const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2
          const cos = Math.cos(angle)
          const sin = Math.sin(angle)
          const len = Math.max(2, value * maxLen)
          const x1 = cos * innerR + 1
          const y1 = sin * innerR + 1
          const x2 = cos * (innerR + len) + 1
          const y2 = sin * (innerR + len) + 1
          this.graphics.moveTo(x1, y1).lineTo(x2, y2)
          this.graphics.stroke({
            width: cfg.barWidth + 0.5,
            color: 0x7a8494,
            alpha: 0.35,
            cap: 'round',
          })
        }

        for (let i = 0; i < barCount; i++) {
          const value = values[i]!
          const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2
          const cos = Math.cos(angle)
          const sin = Math.sin(angle)
          const len = Math.max(2, value * maxLen)
          const x1 = cos * innerR
          const y1 = sin * innerR
          const x2 = cos * (innerR + len)
          const y2 = sin * (innerR + len)
          this.graphics.moveTo(x1, y1).lineTo(x2, y2)
          this.graphics.stroke({
            width: cfg.barWidth,
            color: neumorphicBarColor(value),
            cap: 'round',
          })
        }
      } else {
        for (let i = 0; i < barCount; i++) {
          const value = values[i]!
          const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2
          const cos = Math.cos(angle)
          const sin = Math.sin(angle)
          const len = Math.max(2, value * maxLen)
          const x1 = cos * innerR
          const y1 = sin * innerR
          const x2 = cos * (innerR + len)
          const y2 = sin * (innerR + len)
          const t = i / barCount
          const r = Math.round(pr + (sr - pr) * t)
          const g = Math.round(pg + (sg - pg) * t)
          const b = Math.round(pb + (sb - pb) * t)
          const color = (r << 16) | (g << 8) | b
          this.graphics.moveTo(x1, y1).lineTo(x2, y2)
          this.graphics.stroke({ width: cfg.barWidth, color, alpha: 0.85, cap: 'round' })
        }
      }
    } catch {
      this.container.visible = false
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
