import { BlurFilter, Container, Graphics, type FederatedPointerEvent } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import type { AudioReactiveState } from '~/types/visualizer'
import {
  STARS_MAX_COUNT,
  clampStarsParam,
  type StarsLayer,
} from '@/layers/stars/model'
import { hexToRgb } from '~/features/audio/frequencyBands'
import { safeGraphicsClear } from '~/utils/pixiGraphics'

export interface StarsTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
  density: number
  size: number
  speed: number
  warp: number
}

/** Far / near clip in world depth units (fly-through volume). */
const Z_FAR = 1
const Z_NEAR = 0.045
/** Lateral world half-extent — wide enough that distant stars fill the frame. */
const XY_EXTENT = 0.92

/**
 * Shared diffraction-spike orientation for the whole field.
 * Spikes are an optical PSF property (spider vanes), so every star shares
 * the same angle — classic deep-sky “X” at 45°.
 */
const OPTICS_SPIKE_ANGLE = Math.PI / 4
/** Relative length of the secondary mid-arms (same for every star). */
const OPTICS_MID_ARM = 0.42
/** Relative brightness of mid-arms vs primary vanes. */
const OPTICS_MID_STRENGTH = 0.48

/**
 * Physical star sample used for photo-like rendering.
 * Brightness is Pogson magnitude (smaller = brighter); color is Teff (K).
 * Position is a 3D volume we fly through (perspective → screen).
 * @see https://grapeot.github.io/gaia_allsky/principles-en.html
 * @see https://tiffnix.com/star-rendering
 */
interface Star {
  /** World X/Y (centered); projected with fov / z. */
  wx: number
  wy: number
  /** Depth: Z_FAR = distant pinprick, Z_NEAR = about to pass the camera. */
  wz: number
  /** Previous projected screen pos (for motion streaks). */
  prevPx: number
  prevPy: number
  /** Apparent magnitude proxy (~0 brilliant … ~12 pinprick). */
  mag: number
  /** Effective temperature Kelvin (blackbody color). */
  teff: number
  phase: number
  /** Multi-frequency scintillation rates (Hz-ish). */
  f1: number
  f2: number
  f3: number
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

/** Pogson: Δ5 mag = ×100 flux. */
function magToFlux(mag: number, mRef: number): number {
  return Math.pow(10, -0.4 * (mag - mRef))
}

/**
 * Blackbody Kelvin → display RGB (Tanner Helland / Mitchell Charity approximation).
 * Valid ~1000–40000 K; Sun (~5772 K) reads near white.
 */
function kelvinToRgb(kelvin: number): [number, number, number] {
  const temp = Math.min(40000, Math.max(1000, kelvin)) / 100
  let r: number
  let g: number
  let b: number
  if (temp <= 66) {
    r = 255
    g = 99.4708025861 * Math.log(temp) - 161.1195681661
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592)
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492)
    b = 255
  }
  return [
    Math.max(0, Math.min(255, Math.round(r))),
    Math.max(0, Math.min(255, Math.round(g))),
    Math.max(0, Math.min(255, Math.round(b))),
  ]
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): number {
  const u = Math.min(1, Math.max(0, t))
  const r = Math.round(a[0] + (b[0] - a[0]) * u)
  const g = Math.round(a[1] + (b[1] - a[1]) * u)
  const bl = Math.round(a[2] + (b[2] - a[2]) * u)
  return (r << 16) | (g << 8) | bl
}

function rgbTuple(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff]
}

function packRgb(rgb: [number, number, number]): number {
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
}

/**
 * Sample Teff with a rough field-star population (mostly cool dwarfs,
 * fewer hot A/B). Bright stars get a slight hot/giant bias.
 */
function sampleTeff(rand: () => number, mag: number): number {
  const luminous = mag < 4.5
  const u = rand()
  if (luminous) {
    if (u < 0.12) return 3200 + rand() * 900 // cool giant / accent
    if (u < 0.45) return 5200 + rand() * 1800 // solar-ish
    if (u < 0.78) return 7500 + rand() * 4500 // A / early F
    return 12000 + rand() * 14000 // hot B/O
  }
  if (u < 0.48) return 2800 + rand() * 1400 // M/K red dwarfs
  if (u < 0.78) return 4200 + rand() * 1600 // K/G
  if (u < 0.93) return 5800 + rand() * 2200 // G/F
  return 8500 + rand() * 7000 // rare hot field
}

/** Luminosity function: many faint, few brilliant (catalog-like). */
function sampleMag(rand: () => number): number {
  // Power-law favoring high (faint) magnitudes; rare mag≲2 anchors.
  return 0.4 + Math.pow(rand(), 0.38) * 11.2
}

/**
 * Deep-sky starfield: Pogson flux, blackbody Teff colors, narrow shared PSF,
 * energy-conserving bloom spillover, 1/r diffraction spikes. Seeded for export.
 */
export class PixiStarsRenderer {
  private readonly root: Container
  private readonly container: Container
  private readonly bloomGraphics: Graphics
  private readonly graphics: Graphics
  private readonly bloomBlur: BlurFilter
  private hitArea: Graphics | null = null
  private selectionBounds = { x: 0, y: 0, width: 1, height: 1 }
  private stars: Star[] = []
  private rng = mulberry32(1)
  private seedKey = ''
  private lastElapsed = 0
  private pointerDownHandler?: (event: FederatedPointerEvent) => void
  /** Cached draw order (rebuilt when active count changes). */
  private order: number[] = []
  private orderCount = -1

  constructor(root: Container) {
    this.root = root
    this.container = new Container()
    this.bloomGraphics = new Graphics()
    this.graphics = new Graphics()
    this.bloomBlur = new BlurFilter({
      strength: 6,
      quality: 3,
      kernelSize: 5,
    })
    this.bloomBlur.padding = 36
    this.bloomGraphics.filters = null
    this.bloomGraphics.blendMode = 'add'
    this.container.addChild(this.bloomGraphics)
    this.container.addChild(this.graphics)
    this.root.addChild(this.container)
  }

  private ensurePool(seedKey: string) {
    // Rev bump forces rebuild when star schema changes.
    const key = `${seedKey}:v4`
    if (this.seedKey === key && this.stars.length === STARS_MAX_COUNT) return
    this.seedKey = key
    this.rng = mulberry32(hashString(key))
    this.stars = Array.from({ length: STARS_MAX_COUNT }, () => this.spawnFresh())
    this.orderCount = -1
  }

  /** Lateral world position — scattered across the volume, never center-tunnel. */
  private sampleWorldXY(rand: () => number): { wx: number; wy: number } {
    const cluster = rand()
    if (cluster > 0.58) {
      const hubs = [
        [-0.35, -0.18],
        [0.38, -0.12],
        [-0.08, 0.32],
        [0.22, 0.28],
        [-0.28, 0.08],
        [0.12, -0.36],
      ] as const
      const hub = hubs[Math.floor(rand() * hubs.length)]!
      const spread = 0.08 + rand() * 0.28
      const a = rand() * Math.PI * 2
      const r = Math.pow(rand(), 0.55) * spread
      return {
        wx: hub[0] + Math.cos(a) * r,
        wy: hub[1] + Math.sin(a) * r,
      }
    }
    const a = rand() * Math.PI * 2
    const r = Math.sqrt(rand()) * XY_EXTENT
    return { wx: Math.cos(a) * r, wy: Math.sin(a) * r }
  }

  private spawnFresh(atFar = false): Star {
    const rand = this.rng
    const mag = sampleMag(rand)
    const { wx, wy } = this.sampleWorldXY(rand)
    const wz = atFar
      ? Z_FAR * (0.88 + rand() * 0.12)
      : Z_NEAR + rand() * (Z_FAR - Z_NEAR)
    return {
      wx,
      wy,
      wz,
      prevPx: Number.NaN,
      prevPy: Number.NaN,
      mag,
      teff: sampleTeff(rand, mag),
      phase: rand() * Math.PI * 2,
      f1: 0.35 + rand() * 1.1,
      f2: 1.2 + rand() * 2.4,
      f3: 3.0 + rand() * 4.5,
    }
  }

  /** Recycle past the camera: new star appears far ahead at a random sky position. */
  private respawnFar(p: Star) {
    Object.assign(p, this.spawnFresh(true))
  }

  private starDisplayColor(
    teff: number,
    tint: [number, number, number],
    flux: number,
  ): { core: number; glow: number } {
    const bb = kelvinToRgb(teff)
    // Bright stars desaturate toward white (sensor saturation / eye response).
    const blowout = Math.min(1, Math.max(0, (Math.log10(flux + 1e-6) + 0.3) * 0.35))
    const coreRgb: [number, number, number] = [
      Math.round(bb[0] + (255 - bb[0]) * blowout * 0.85),
      Math.round(bb[1] + (255 - bb[1]) * blowout * 0.85),
      Math.round(bb[2] + (255 - bb[2]) * blowout * 0.85),
    ]
    const core = mixRgb(coreRgb, tint, 0.12)
    const glowMix = mixRgb(bb, teff < 4500 ? rgbTuple(0xffe0a8) : rgbTuple(0xc8e0ff), 0.35)
    const glow = mixRgb(rgbTuple(glowMix), tint, 0.1)
    return { core, glow }
  }

  private ensureOrder(activeCount: number) {
    if (this.order.length !== activeCount) {
      this.order = Array.from({ length: activeCount }, (_, i) => i)
    }
    // Far → near so approaching stars paint over distant field.
    this.order.sort((a, b) => this.stars[b]!.wz - this.stars[a]!.wz)
    this.orderCount = activeCount
  }

  update(
    layer: StarsLayer,
    size: EngineSize,
    elapsed: number,
    transform: StarsTransform,
    analysis: AudioReactiveState | null,
  ) {
    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)
    const halfW = viewW * 0.5
    const halfH = viewH * 0.5

    this.ensurePool(layer.id)

    const density = clampStarsParam('density', transform.density)
    const sizeAmt = clampStarsParam('size', transform.size)
    const speedAmt = clampStarsParam('speed', transform.speed)
    const warpAmt = clampStarsParam('warp', transform.warp)
    const glowAmt = clampStarsParam('glow', layer.glow)
    const audioAmt = clampStarsParam('audioReactive', layer.audioReactive)

    const bass = analysis?.bass ?? 0
    const treble = analysis?.treble ?? 0
    const energy = analysis?.energy ?? analysis?.volume ?? 0
    const transient = analysis?.transient ?? 0
    const breath = audioAmt * (0.12 + energy * 0.4)
    const scintBoost = audioAmt * treble * 0.45
    const flightBoost = audioAmt * (bass * 0.25 + energy * 0.2 + transient * 0.35)

    if (glowAmt > 0.02) {
      this.bloomBlur.strength = 4 + glowAmt * (8 + breath * 3)
      this.bloomGraphics.filters = [this.bloomBlur]
    } else {
      this.bloomGraphics.filters = null
    }

    const activeCount = Math.round(density * STARS_MAX_COUNT)
    const dt = Math.min(0.05, Math.max(0, elapsed - this.lastElapsed))
    this.lastElapsed = elapsed

    // Flight 0 = frozen field. Warp/audio only scale motion when Flight > 0.
    const flying = speedAmt > 0.001
    const flight = flying
      ? (speedAmt * 0.58 + warpAmt * 0.32 * speedAmt + flightBoost * 0.4 * speedAmt) * dt
      : 0
    const sway = flying ? 0.012 * speedAmt * 0.55 * dt : 0

    // Perspective FOV — larger = wider sky when far; stars peel past at the edges when near.
    const fov = 0.42 + sizeAmt * 0.08

    if (flying) {
      for (let i = 0; i < activeCount; i++) {
        const p = this.stars[i]!
        p.wz -= flight
        p.wx += Math.sin(elapsed * 0.11 + p.phase) * sway
        p.wy += Math.cos(elapsed * 0.09 + p.phase * 1.2) * sway * 0.85

        if (p.wz <= Z_NEAR) {
          this.respawnFar(p)
          continue
        }

        // Off the frustum while near → recycle far ahead (not at center).
        const k = fov / p.wz
        const sx = p.wx * k
        const sy = p.wy * k
        if (p.wz < 0.35 && (Math.abs(sx) > 1.35 || Math.abs(sy) > 1.35)) {
          this.respawnFar(p)
        }
      }
    }

    if (!safeGraphicsClear(this.bloomGraphics) || !safeGraphicsClear(this.graphics)) {
      this.container.visible = false
      return
    }

    const tint = hexToRgb(layer.color) as [number, number, number]
    const layerScale =
      transform.scale * Math.max(transform.scaleX ?? 1, transform.scaleY ?? 1)
    const pxScale = Math.min(viewW, viewH) * layerScale
    // Shared narrow PSF core (~0.6–1.2 px) — GAIA principle: size from energy, not brush.
    const corePx = Math.max(0.35, pxScale * 0.00055 * (0.55 + sizeAmt * 0.9))
    const cx = halfW + transform.offsetX * halfW
    const cy = halfH + transform.offsetY * halfH

    this.container.visible = true
    this.container.zIndex = transform.zIndex
    this.container.position.set(cx, cy)
    this.container.rotation = (transform.rotation * Math.PI) / 180
    const opacity = Math.min(1, transform.opacity)
    this.bloomGraphics.alpha = opacity
    this.graphics.alpha = opacity

    // Streaks only while flying; warp lengthens trails.
    const streakAmt = flying
      ? Math.min(1, speedAmt * 0.55 + warpAmt * 0.95 * speedAmt + flightBoost * 0.35 * speedAmt)
      : 0
    // Magnitude reference: brighter stars (low mag) sit near display ceiling.
    const mRef = 3.2 - breath * 0.6
    const satLine = 1.05 // linear flux above this spills into bloom wings

    this.ensureOrder(activeCount)

    for (const i of this.order) {
      const p = this.stars[i]!
      const depth = Math.max(Z_NEAR, p.wz)
      const invZ = fov / depth
      // Near stars grow / brighten; far stars stay pinpricks across the whole sky.
      const nearness = 1 - (depth - Z_NEAR) / (Z_FAR - Z_NEAR)
      const px = p.wx * invZ * halfW
      const py = p.wy * invZ * halfH

      const flux =
        magToFlux(p.mag, mRef) * (0.35 + nearness * 0.85) * (0.7 + invZ * 0.35)
      // Multi-frequency scintillation (atmospheric / sensor shimmer).
      const scint =
        1
        - (0.045 + Math.min(0.22, p.mag * 0.018))
          * (
            0.45 * Math.sin(elapsed * p.f1 + p.phase)
            + 0.35 * Math.sin(elapsed * p.f2 + p.phase * 1.7)
            + 0.2 * Math.sin(elapsed * p.f3 + p.phase * 0.6)
          )
          * (0.55 + scintBoost)
      const linear = flux * scint * (0.92 + breath * 0.15)
      // Soft shoulder tone map into [0,1] display.
      const display = linear / (1 + linear * 0.55)
      const alpha = Math.min(1, 0.15 + display * 0.95)
      const { core, glow } = this.starDisplayColor(p.teff, tint, linear)

      // Motion streak along true flight path (prev → current), not center-radial.
      if (
        streakAmt > 0.08
        && Number.isFinite(p.prevPx)
        && nearness > 0.18
        && linear > 0.2
      ) {
        const dx = px - p.prevPx
        const dy = py - p.prevPy
        const travel = Math.hypot(dx, dy)
        if (travel > 0.35) {
          const len = Math.min(
            travel * (1.2 + streakAmt * 4.5 + nearness * 3),
            6 + streakAmt * 48 + nearness * 28,
          )
          const ux = dx / travel
          const uy = dy / travel
          this.graphics
            .moveTo(px - ux * len, py - uy * len)
            .lineTo(px, py)
            .stroke({
              width: Math.max(0.28, corePx * (0.35 + nearness * 0.35)),
              color: core,
              alpha: alpha * (0.12 + streakAmt * 0.38) * nearness,
              cap: 'round',
            })
        }
      }
      p.prevPx = px
      p.prevPy = py

      // Energy-conserving saturated spillover (GAIA-style wings).
      const overflow = Math.max(0, linear - satLine)
      if (glowAmt > 0.02 && overflow > 0.02) {
        const wingEnergy = overflow * glowAmt
        const wingNear = corePx * (2.6 + glowAmt * 2.2) // ~3 px scale
        const wingFar = corePx * (7 + glowAmt * 6 + display * 0.4) // ~9 px scale
        this.bloomGraphics
          .circle(px, py, wingFar)
          .fill({ color: glow, alpha: Math.min(0.22, wingEnergy * 0.07) })
        this.bloomGraphics
          .circle(px, py, wingNear)
          .fill({ color: glow, alpha: Math.min(0.38, wingEnergy * 0.14) })
      }

      // Mid-bright soft Airy glow (no extra energy — clipped core halo).
      if (glowAmt > 0.02 && linear > 0.55 && overflow <= 0.02) {
        const haloR = corePx * (2.2 + display * 2.5)
        this.bloomGraphics
          .circle(px, py, haloR)
          .fill({ color: glow, alpha: alpha * glowAmt * 0.08 * display })
      }

      // Faint chromatic ghost rings — only rare saturated stars.
      if (linear > 3.2 && glowAmt > 0.18) {
        const ringR = corePx * (18 + Math.min(14, overflow * 3))
        const ringA = Math.min(0.09, alpha * glowAmt * 0.045)
        this.graphics
          .circle(px, py, ringR)
          .stroke({ width: Math.max(0.5, corePx * 0.25), color: glow, alpha: ringA })
        this.graphics
          .circle(px + 0.7, py - 0.5, ringR * 0.55)
          .stroke({
            width: Math.max(0.35, corePx * 0.15),
            color: p.teff < 4500 ? 0xffd0a0 : 0xa8c8ff,
            alpha: ringA * 0.65,
          })
        this.graphics
          .circle(px - 0.55, py + 0.55, ringR * 0.55)
          .stroke({
            width: Math.max(0.3, corePx * 0.12),
            color: 0xffffff,
            alpha: ringA * 0.4,
          })
      }

      // Diffraction spikes — shared optics angle for every star (spider PSF).
      // Visible length grows with brightness; mid-arms are the same relative size.
      if (linear > 1.2 && p.mag < 5.2) {
        const bright = Math.min(1, Math.pow(Math.max(0, linear - 0.8) / 4, 0.55))
        const arm =
          corePx * (10 + bright * 36 + glowAmt * 5) * (0.85 + display * 0.35)
        const spikeBase = Math.min(
          0.78,
          alpha * (0.12 + bright * 0.7) * (0.4 + glowAmt * 0.55),
        )
        const a0 = OPTICS_SPIKE_ANGLE
        const drawArm = (
          angle: number,
          length: number,
          strength: number,
          segs: number,
        ) => {
          const cos = Math.cos(angle)
          const sin = Math.sin(angle)
          for (const dir of [-1, 1] as const) {
            for (let s = 0; s < segs; s++) {
              const t0 = s / segs
              const t1 = (s + 1) / segs
              // Intensity ~ 1/r² along the vane diffraction arm.
              const fall = 1 / (1 + t0 * t0 * 14)
              const x0 = px + cos * length * t0 * dir
              const y0 = py + sin * length * t0 * dir
              const x1 = px + cos * length * t1 * dir
              const y1 = py + sin * length * t1 * dir
              // Soft colored wing
              this.graphics
                .moveTo(x0, y0)
                .lineTo(x1, y1)
                .stroke({
                  width: Math.max(0.22, corePx * (0.1 - t0 * 0.06) * strength),
                  color: glow,
                  alpha: spikeBase * fall * 0.38 * strength,
                  cap: 'round',
                })
              // Thin white core of the spike
              if (s < segs - 1) {
                this.graphics
                  .moveTo(x0, y0)
                  .lineTo(x1, y1)
                  .stroke({
                    width: Math.max(0.14, corePx * (0.045 - t0 * 0.028) * strength),
                    color: 0xffffff,
                    alpha: spikeBase * fall * 0.88 * strength,
                    cap: 'round',
                  })
              }
            }
          }
        }

        // Primary 4 vanes — same orientation on every star.
        for (let k = 0; k < 2; k++) {
          drawArm(a0 + (k * Math.PI) / 2, arm, 1, 5)
        }
        // Shorter mid-arms (shared secondary diffraction), only when bright enough.
        if (bright > 0.22) {
          const midLen = arm * OPTICS_MID_ARM
          for (let k = 0; k < 2; k++) {
            drawArm(
              a0 + Math.PI / 4 + (k * Math.PI) / 2,
              midLen,
              OPTICS_MID_STRENGTH * (0.7 + bright * 0.3),
              3,
            )
          }
        }
      }

      // Shared narrow hard core — far = pinprick, near = slightly larger.
      const coreR =
        corePx * (0.5 + Math.min(1.8, display * 1.05) + nearness * 0.55)
      this.graphics.circle(px, py, Math.max(0.28, coreR)).fill({ color: core, alpha })
      if (display > 0.35) {
        this.graphics
          .circle(px, py, Math.max(0.2, coreR * 0.38))
          .fill({
            color: packRgb([255, 255, 255]),
            alpha: alpha * (0.4 + display * 0.5),
          })
      }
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
        || current === this.bloomGraphics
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
    this.bloomGraphics.filters = null
    try {
      this.bloomBlur.destroy()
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
