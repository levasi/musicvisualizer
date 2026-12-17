import { BlurFilter, Container, Graphics, type FederatedPointerEvent } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import type { AudioReactiveState } from '@/types/visualizer'
import {
  clampDiscoLightsParam,
  type DiscoLightsLayer,
} from '@/layers/discoLights/model'
import { hexToRgb } from '~/features/audio/frequencyBands'
import { safeGraphicsClear } from '~/utils/pixiGraphics'

export interface DiscoLightsTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
  /** 1 = normal; includes audio / timeline modulation. */
  brightness: number
}

interface Fixture {
  /** Beam sweep angular frequency multiplier. */
  sweepRate: number
  sweepPhase: number
  /** Secondary sweep harmonic phase so motion isn't a pure pendulum. */
  sweepPhase2: number
  /** Phases for the drifting haze texture along the beam. */
  smokePhase: number
  smokePhase2: number
  /** Per-light hue offset jitter (0–1). */
  hueJitter: number
}

const MAX_FIXTURES = 12

/** Strength of the blurred scattered-light glow around each beam. */
const HAZE_AMOUNT = 0.5

/** Lengthwise slices per beam (denser near the lens) for distance falloff + haze texture. */
const BEAM_SEGMENTS = 12

/** Strip-count range for a beam's cross-section; wide beams need more to avoid visible bands. */
const BEAM_PROFILE_MIN_STRIPS = 6
const BEAM_PROFILE_MAX_STRIPS = 16
/** Summed alpha at the beam's center line. */
const BEAM_PROFILE_PEAK = 0.63

type BeamProfile = ReadonlyArray<readonly [number, number, number]>

/**
 * Nested strips stacked additively to build a smooth Gaussian cross-section:
 * [width fraction, alpha weight, whiten toward a hot core]. Strip k covers
 * |x| ≤ k/N, so the summed alpha at lateral position x follows exp(-4.5x²)
 * in steps of 1/N — fine enough that wide beams don't break into visible bands.
 */
function buildBeamProfile(stripCount: number): BeamProfile {
  const profile = (x: number) => Math.exp(-4.5 * x * x)
  const strips: Array<readonly [number, number, number]> = []
  for (let k = 1; k <= stripCount; k++) {
    const inner = (k - 1) / stripCount
    const outer = k / stripCount
    const next = k === stripCount ? 0 : profile(outer)
    const weight = BEAM_PROFILE_PEAK * (profile(inner) - next)
    const whiten = Math.max(0, 1 - outer * 3.2) * 0.7
    strips.push([outer, weight, whiten] as const)
  }
  // Widest first so the hot core is drawn last.
  return strips.reverse()
}

const BEAM_PROFILES: readonly BeamProfile[] = Array.from(
  { length: BEAM_PROFILE_MAX_STRIPS + 1 },
  (_, n) => (n >= BEAM_PROFILE_MIN_STRIPS ? buildBeamProfile(n) : []),
)

/** Fewer strips for narrow beams (bands are sub-pixel there), the full set for wide ones. */
function beamProfileFor(spread: number): BeamProfile {
  const n = Math.round(
    BEAM_PROFILE_MIN_STRIPS + spread * (BEAM_PROFILE_MAX_STRIPS - BEAM_PROFILE_MIN_STRIPS),
  )
  return BEAM_PROFILES[Math.min(BEAM_PROFILE_MAX_STRIPS, Math.max(BEAM_PROFILE_MIN_STRIPS, n))]!
}

/**
 * How far a point must travel along (dx, dy) to leave the frame expanded by `margin`.
 * Returns 0 when the point is already outside.
 */
function distanceToLeaveFrame(
  x: number,
  y: number,
  dx: number,
  dy: number,
  width: number,
  height: number,
  margin: number,
): number {
  const minX = -margin
  const minY = -margin
  const maxX = width + margin
  const maxY = height + margin
  if (x <= minX || x >= maxX || y <= minY || y >= maxY) return 0
  const tx = dx > 1e-6 ? (maxX - x) / dx : dx < -1e-6 ? (minX - x) / dx : Infinity
  const ty = dy > 1e-6 ? (maxY - y) / dy : dy < -1e-6 ? (minY - y) / dy : Infinity
  const t = Math.min(tx, ty)
  return Number.isFinite(t) ? t : 0
}

function mixColor(base: number, toward: number, t: number): number {
  const br = (base >> 16) & 0xff
  const bg = (base >> 8) & 0xff
  const bb = base & 0xff
  const r = Math.round(br + (((toward >> 16) & 0xff) - br) * t)
  const g = Math.round(bg + (((toward >> 8) & 0xff) - bg) * t)
  const b = Math.round(bb + ((toward & 0xff) - bb) * t)
  return (r << 16) | (g << 8) | b
}

/** Light intensity along a beam (d = 0 at the lens … 1 at the far end). */
function beamFalloff(d: number): number {
  return Math.pow(1 - d, 1.5) * (0.5 + 0.5 * Math.exp(-d * 4.5))
}

function hashString(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

/** HSL (h 0–1, s/l 0–1) → 0xRRGGBB. */
function hslToHex(h: number, s: number, l: number): number {
  const hue = ((h % 1) + 1) % 1
  const a = s * Math.min(l, 1 - l)
  const channel = (n: number) => {
    const k = (n + hue * 12) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return (channel(0) << 16) | (channel(8) << 8) | channel(4)
}

function hexToInt(hex: string): number {
  const [r, g, b] = hexToRgb(hex)
  return (r << 16) | (g << 8) | b
}

/**
 * Club-style light show: sweeping beams from the top edge,
 * stepping colors on the beat. Fixture motion is seeded from the
 * layer id and driven by elapsed time so preview and export stay aligned.
 */
export class PixiDiscoLightsRenderer {
  private readonly root: Container
  private readonly container: Container
  private readonly hazeGraphics: Graphics
  private readonly graphics: Graphics
  private readonly hazeBlur: BlurFilter
  private hitArea: Graphics | null = null
  private selectionBounds = { x: 0, y: 0, width: 1, height: 1 }
  private fixtures: Fixture[] = []
  private seedKey = ''
  private lastElapsed = 0
  /** Advances on each kick hit; steps colors around the palette. */
  private beatStep = 0
  /** Smoothed step so color changes glide instead of snapping. */
  private beatStepSmooth = 0
  private pointerDownHandler?: (event: FederatedPointerEvent) => void

  constructor(root: Container) {
    this.root = root
    this.container = new Container()
    this.hazeGraphics = new Graphics()
    this.graphics = new Graphics()
    this.hazeGraphics.blendMode = 'add'
    this.graphics.blendMode = 'add'
    this.hazeBlur = new BlurFilter({ strength: 10 + HAZE_AMOUNT * 26, quality: 3, kernelSize: 5 })
    this.hazeBlur.padding = 48
    this.hazeGraphics.filters = [this.hazeBlur]
    this.container.addChild(this.hazeGraphics)
    this.container.addChild(this.graphics)
    this.root.addChild(this.container)
  }

  private ensureFixtures(seedKey: string) {
    if (this.seedKey === seedKey && this.fixtures.length === MAX_FIXTURES) return
    this.seedKey = seedKey
    const rand = mulberry32(hashString(seedKey))
    this.fixtures = Array.from({ length: MAX_FIXTURES }, () => ({
      sweepRate: 0.7 + rand() * 0.8,
      sweepPhase: rand() * Math.PI * 2,
      sweepPhase2: rand() * Math.PI * 2,
      smokePhase: rand() * Math.PI * 2,
      smokePhase2: rand() * Math.PI * 2,
      hueJitter: rand() * 0.08,
    }))
  }

  private fixtureColor(
    layer: DiscoLightsLayer,
    index: number,
    count: number,
    elapsed: number,
    speed: number,
    palette: readonly number[],
    fixture: Fixture,
  ): number {
    if (layer.colorMode === 'custom') {
      const slot = Math.floor(index + this.beatStepSmooth + 0.5)
      return palette[((slot % palette.length) + palette.length) % palette.length]!
    }
    const hue =
      index / Math.max(1, count)
      + fixture.hueJitter
      + elapsed * (0.02 + speed * 0.08)
      + this.beatStepSmooth * 0.17
    return hslToHex(hue, 1, 0.56)
  }

  /**
   * Volumetric beam: a cone that starts at the lens aperture, built from lengthwise
   * slices (intensity falls off with distance and drifts like smoke) and nested
   * strips (soft edges, white-hot core), all blended additively. The source
   * itself is not drawn; fixtures sit above the frame.
   */
  private drawBeam(
    ox: number,
    oy: number,
    angle: number,
    length: number,
    halfAngle: number,
    aperture: number,
    color: number,
    alpha: number,
    elapsed: number,
    fixture: Fixture,
    profile: BeamProfile,
  ) {
    const ux = Math.cos(angle)
    const uy = Math.sin(angle)
    const nx = -uy
    const ny = ux
    const spreadRate = Math.tan(halfAngle)

    // Distances + per-slice intensity shared by every strip of this beam.
    const dists: number[] = []
    const weights: number[] = []
    for (let j = 0; j <= BEAM_SEGMENTS; j++) {
      const d = Math.pow(j / BEAM_SEGMENTS, 1.4)
      dists.push(d * length)
      const smoke =
        0.78
        + 0.14 * Math.sin(d * 11 - elapsed * 0.9 + fixture.smokePhase)
        + 0.08 * Math.sin(d * 23 + elapsed * 0.55 + fixture.smokePhase2)
      weights.push(beamFalloff(d) * smoke)
    }

    const strip = (target: Graphics, widthMul: number, stripColor: number, stripAlpha: number) => {
      for (let j = 0; j < BEAM_SEGMENTS; j++) {
        const a = Math.min(1, stripAlpha * (weights[j]! + weights[j + 1]!) * 0.5)
        if (a < 0.002) continue
        const s0 = dists[j]!
        const s1 = dists[j + 1]!
        const w0 = (aperture + s0 * spreadRate) * widthMul
        const w1 = (aperture + s1 * spreadRate) * widthMul
        const cx0 = ox + ux * s0
        const cy0 = oy + uy * s0
        const cx1 = ox + ux * s1
        const cy1 = oy + uy * s1
        target
          .poly([
            cx0 + nx * w0, cy0 + ny * w0,
            cx1 + nx * w1, cy1 + ny * w1,
            cx1 - nx * w1, cy1 - ny * w1,
            cx0 - nx * w0, cy0 - ny * w0,
          ])
          .fill({ color: stripColor, alpha: a })
      }
    }

    for (const [widthMul, weight, whiten] of profile) {
      strip(this.graphics, widthMul, whiten > 0 ? mixColor(color, 0xffffff, whiten) : color, alpha * weight)
    }
    // Wide scattered light in the haze (blurred layer).
    strip(this.hazeGraphics, 1.5, color, alpha * HAZE_AMOUNT * 0.16)
  }

  update(
    layer: DiscoLightsLayer,
    size: EngineSize,
    elapsed: number,
    transform: DiscoLightsTransform,
    analysis: AudioReactiveState | null,
  ) {
    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)
    const halfW = viewW * 0.5
    const halfH = viewH * 0.5

    this.ensureFixtures(layer.id)

    const count = clampDiscoLightsParam('count', layer.count)
    const speed = clampDiscoLightsParam('speed', layer.speed)
    const spread = clampDiscoLightsParam('spread', layer.spread)
    const sweep = clampDiscoLightsParam('sweep', layer.sweep)
    const brightness = clampDiscoLightsParam('brightness', transform.brightness)

    // Seeking backwards (scrub, replay, export restart) restarts the color sequence so a
    // run from the top matches a fresh export renderer, which also starts at step 0.
    if (elapsed < this.lastElapsed - 0.25) {
      this.beatStep = 0
      this.beatStepSmooth = 0
    }
    const dt = Math.min(0.1, Math.max(0, elapsed - this.lastElapsed))
    this.lastElapsed = elapsed

    const kickHit = Boolean(analysis?.kickHit)
    if (kickHit && dt > 0) {
      this.beatStep += 1
    }
    this.beatStepSmooth += (this.beatStep - this.beatStepSmooth) * (1 - Math.exp(-dt * 10))

    // Per-slice alpha is capped at 1 in drawBeam, so the full 0–2 brightness range stays visible.
    const lightAlpha = Math.max(0, brightness)

    if (
      !safeGraphicsClear(this.hazeGraphics)
      || !safeGraphicsClear(this.graphics)
    ) {
      this.container.visible = false
      return
    }

    const layerScale =
      transform.scale * Math.max(transform.scaleX ?? 1, transform.scaleY ?? 1)
    const cx = halfW + transform.offsetX * halfW
    const cy = halfH + transform.offsetY * halfH

    this.container.visible = true
    this.container.zIndex = transform.zIndex
    this.container.position.set(cx, cy)
    this.container.rotation = (transform.rotation * Math.PI) / 180
    const opacity = Math.min(1, transform.opacity)
    this.container.alpha = opacity

    const palette = [hexToInt(layer.colorA), hexToInt(layer.colorB), hexToInt(layer.colorC)]
    const motionTime = elapsed * (0.15 + speed * 1.85)
    const length = Math.hypot(viewW, viewH) * 1.2 * layerScale
    const halfAngle = 0.012 + spread * 0.13
    const aperture = Math.max(2, Math.min(viewW, viewH) * 0.009 * layerScale)
    const maxSwing = sweep * 0.85
    const span = viewW * 0.8 * layerScale
    const profile = beamProfileFor(spread)
    const rot = this.container.rotation
    const cosR = Math.cos(rot)
    const sinR = Math.sin(rot)
    const margin = aperture * 6
    for (let i = 0; i < count; i++) {
      const f = this.fixtures[i]!
      const t = count === 1 ? 0.5 : i / (count - 1)
      const ox = (t - 0.5) * span
      // Fixtures hang just above the frame: only the beams are visible, never the source.
      let oy = -halfH - margin
      // Mirror alternate fixtures so beams cross each other.
      const dir = i % 2 === 0 ? 1 : -1
      const phase = motionTime * f.sweepRate
      const swing =
        0.78 * Math.sin(phase + f.sweepPhase)
        + 0.22 * Math.sin(phase * 1.73 + f.sweepPhase2)
      const angle =
        Math.PI / 2
        + dir * swing * maxSwing
      // Position Y / rotation can carry the fixture into view: slide it back along its
      // beam until it sits outside the frame again, extending the beam to compensate.
      const ux = Math.cos(angle)
      const uy = Math.sin(angle)
      const pullBack = distanceToLeaveFrame(
        cx + cosR * ox - sinR * oy,
        cy + sinR * ox + cosR * oy,
        -(cosR * ux - sinR * uy),
        -(sinR * ux + cosR * uy),
        viewW,
        viewH,
        margin,
      )
      let ox2 = ox
      let beamLength = length
      if (pullBack > 0) {
        ox2 -= ux * pullBack
        oy -= uy * pullBack
        beamLength += pullBack
      }
      const color = this.fixtureColor(layer, i, count, elapsed, speed, palette, f)
      this.drawBeam(ox2, oy, angle, beamLength, halfAngle, aperture, color, lightAlpha, elapsed, f, profile)
    }

    this.selectionBounds = {
      x: cx - halfW,
      y: cy - halfH,
      width: viewW,
      height: viewH,
    }
    this.syncHitArea(viewW, viewH)
  }

  private syncHitArea(width: number, height: number) {
    if (!this.hitArea) {
      this.hitArea = new Graphics()
      this.hitArea.alpha = 0.001
      this.container.addChildAt(this.hitArea, 0)
    }
    if (!safeGraphicsClear(this.hitArea)) return
    this.hitArea.rect(-width / 2, -height / 2, width, height).fill({ color: 0xffffff, alpha: 1 })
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
        || current === this.hazeGraphics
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
    this.hazeGraphics.filters = null
    try {
      this.hazeBlur.destroy()
    } catch {
      /* already destroyed */
    }
    try {
      this.root.removeChild(this.container)
    } catch {
      /* already detached */
    }
    this.container.destroy({ children: true })
  }
}
