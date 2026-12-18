import {
  BlurFilter,
  BufferImageSource,
  Container,
  Graphics,
  Matrix,
  Mesh,
  MeshGeometry,
  Texture,
  type FederatedPointerEvent,
} from 'pixi.js'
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
  /** Per-light hue offset jitter (0–1). */
  hueJitter: number
}

const MAX_FIXTURES = 12

/** Strength of the blurred scattered-light glow around each beam. */
const HAZE_AMOUNT = 0.5

/**
 * Texels in the haze glow's lengthwise intensity ramp: one cone filled with this texture fades
 * smoothly along the beam.
 */
export const RAMP_TEXELS = 256
/**
 * Pixi repeats texture fills, so the texel after the beam's far end is the bright first one.
 * The end stops this many texels short, on transparent texels, so nothing wraps into the beam.
 */
export const RAMP_END_PAD = 8
const RAMP_LENGTH_TEXELS = RAMP_TEXELS - RAMP_END_PAD - 0.5

/**
 * Texture fill matrix (ramp pixels → layer space): texel 0.5 sits on the lens at (ox, oy) and
 * the ramp runs along the beam, reaching the first transparent texel at `length`.
 */
export function beamRampMatrix(ox: number, oy: number, angle: number, length: number): Matrix {
  const ux = Math.cos(angle)
  const uy = Math.sin(angle)
  const texelLength = length / RAMP_LENGTH_TEXELS
  return new Matrix(
    ux * texelLength,
    uy * texelLength,
    -uy,
    ux,
    ox - ux * texelLength * 0.5,
    oy - uy * texelLength * 0.5,
  )
}

/**
 * Light intensity along a beam: white, with alpha falling off with distance. A smooth fade on
 * purpose; a drifting brightness wave here read as bands travelling down the light.
 */
function createBeamRamp(): Texture {
  const pixels = new Uint8Array(RAMP_TEXELS * 4)
  for (let i = 0; i < RAMP_TEXELS; i++) {
    const d = i / RAMP_LENGTH_TEXELS
    // Premultiplied white: color channels equal alpha.
    pixels.fill(d < 1 ? Math.round(beamFalloff(d) * 255) : 0, i * 4, i * 4 + 4)
  }
  const source = new BufferImageSource({
    resource: pixels,
    width: RAMP_TEXELS,
    height: 1,
    format: 'rgba8unorm',
    alphaMode: 'premultiplied-alpha',
    scaleMode: 'linear',
  })
  return new Texture({ source })
}

/** Summed light at the beam's center line. */
const BEAM_PROFILE_PEAK = 0.63
/** Rows along a beam mesh (denser near the lens, where the cone widens fastest). */
const BEAM_ROWS = 40
/** Beam texture size: across the beam × along it. */
const LUT_ACROSS = 64
const LUT_ALONG = 256

/**
 * Light density across a beam at lateral position x (±1 at the cone edge): a Gaussian
 * exp(-4.5x²) summing to BEAM_PROFILE_PEAK at the center, split into the light's own color and
 * a white-hot core that fades in toward the center line.
 */
export function beamCrossSection(x: number): { color: number; white: number } {
  const profile = (t: number) => Math.exp(-4.5 * t * t)
  // 0.43 keeps the core as white as the old strip-built beams at the default spread.
  const whiten = (t: number) => Math.max(0, 1 - t * 3.2) * 0.43
  const from = Math.abs(x)
  const total = BEAM_PROFILE_PEAK * profile(from)
  // White share: integrate the profile's falloff, weighted by how white each band of it is.
  const steps = 200
  let white = 0
  for (let i = 0; i < steps; i++) {
    const t0 = from + ((1 - from) * i) / steps
    const t1 = from + ((1 - from) * (i + 1)) / steps
    white += BEAM_PROFILE_PEAK * (profile(t0) - profile(t1)) * whiten((t0 + t1) / 2)
  }
  return { color: total - white, white }
}

/**
 * The whole beam in one texture (across × along, premultiplied white, scaled by
 * 1 / BEAM_PROFILE_PEAK), so each beam is drawn once instead of as a stack of faint strips:
 * stacked strips each rounded to whole color steps, and the rounding lined up into bands.
 */
function createBeamTexture(part: 'color' | 'white'): Texture {
  const pixels = new Uint8Array(LUT_ACROSS * LUT_ALONG * 4)
  const across = Array.from({ length: LUT_ACROSS }, (_, i) =>
    beamCrossSection(-1 + (2 * i) / (LUT_ACROSS - 1))[part] / BEAM_PROFILE_PEAK,
  )
  for (let row = 0; row < LUT_ALONG; row++) {
    const falloff = beamFalloff(row / (LUT_ALONG - 1))
    for (let col = 0; col < LUT_ACROSS; col++) {
      const at = (row * LUT_ACROSS + col) * 4
      pixels.fill(Math.round(Math.min(1, falloff * across[col]!) * 255), at, at + 4)
    }
  }
  const source = new BufferImageSource({
    resource: pixels,
    width: LUT_ACROSS,
    height: LUT_ALONG,
    format: 'rgba8unorm',
    alphaMode: 'premultiplied-alpha',
    scaleMode: 'linear',
    addressMode: 'clamp-to-edge',
  })
  return new Texture({ source })
}

/** Row position along the beam, 0 at the lens … 1 at the far end. */
function beamRowDistance(row: number): number {
  return Math.pow(row / BEAM_ROWS, 1.4)
}

/** One light's beam: the color pass and the white core share geometry. */
interface BeamMesh {
  geometry: MeshGeometry
  /**
   * Each pass has a second copy for brightness past full strength: Pixi stores a mesh's
   * opacity in a byte, so alpha above 1 would be clipped.
   */
  color: [Mesh, Mesh]
  white: [Mesh, Mesh]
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
 * Club-style light show: sweeping beams from the top edge of the layer's box,
 * stepping colors on the beat. Fixture motion is seeded from the
 * layer id and driven by elapsed time so preview and export stay aligned.
 */
export class PixiDiscoLightsRenderer {
  private readonly root: Container
  private readonly container: Container
  /** Beam graphics, clipped at the box's top edge so no light (or blurred glow) shows above it. */
  private readonly beams: Container
  private readonly topClip: Graphics
  private readonly hazeGraphics: Graphics
  /** Beam meshes, one per light, created as lights are first shown. */
  private readonly core: Container
  private beamMeshes: BeamMesh[] = []
  private readonly colorTexture = createBeamTexture('color')
  private readonly whiteTexture = createBeamTexture('white')
  private readonly hazeBlur: BlurFilter
  private readonly beamRamp = createBeamRamp()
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
    this.core = new Container()
    this.hazeGraphics.blendMode = 'add'
    this.hazeBlur = new BlurFilter({ strength: 10 + HAZE_AMOUNT * 26, quality: 3, kernelSize: 5 })
    this.hazeBlur.padding = 48
    this.hazeGraphics.filters = [this.hazeBlur]
    this.beams = new Container()
    this.beams.addChild(this.hazeGraphics)
    this.beams.addChild(this.core)
    this.topClip = new Graphics()
    this.beams.mask = this.topClip
    this.container.addChild(this.beams)
    this.container.addChild(this.topClip)
    this.root.addChild(this.container)
  }

  private ensureFixtures(seedKey: string) {
    if (this.seedKey === seedKey && this.fixtures.length === MAX_FIXTURES) return
    this.seedKey = seedKey
    const rand = mulberry32(hashString(seedKey))
    this.fixtures = Array.from({ length: MAX_FIXTURES }, () => {
      const sweepRate = 0.7 + rand() * 0.8
      const sweepPhase = rand() * Math.PI * 2
      const sweepPhase2 = rand() * Math.PI * 2
      // Two draws that used to seed a haze drift: kept so hue jitter stays the same per light.
      rand()
      rand()
      return { sweepRate, sweepPhase, sweepPhase2, hueJitter: rand() * 0.08 }
    })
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

  private beamMesh(index: number): BeamMesh {
    const existing = this.beamMeshes[index]
    if (existing) return existing
    const vertexCount = (BEAM_ROWS + 1) * 2
    const uvs = new Float32Array(vertexCount * 2)
    const indices = new Uint32Array(BEAM_ROWS * 6)
    // Texel centers: the cone edges sit on the outer columns, the lens and far end on the
    // first and last rows.
    const uLeft = 0.5 / LUT_ACROSS
    const uRight = 1 - uLeft
    for (let row = 0; row <= BEAM_ROWS; row++) {
      const v = (0.5 + beamRowDistance(row) * (LUT_ALONG - 1)) / LUT_ALONG
      uvs.set([uLeft, v, uRight, v], row * 4)
      if (row < BEAM_ROWS) {
        const a = row * 2
        indices.set([a, a + 1, a + 3, a, a + 3, a + 2], row * 6)
      }
    }
    const geometry = new MeshGeometry({ positions: new Float32Array(vertexCount * 2), uvs, indices })
    const pass = (texture: Texture): [Mesh, Mesh] => {
      const copies = [0, 1].map(() => {
        const mesh = new Mesh({ geometry, texture })
        mesh.blendMode = 'add'
        mesh.eventMode = 'none'
        this.core.addChild(mesh)
        return mesh
      })
      return [copies[0]!, copies[1]!]
    }
    // Color first, white core on top.
    const beam = { geometry, color: pass(this.colorTexture), white: pass(this.whiteTexture) }
    this.beamMeshes[index] = beam
    return beam
  }

  private showBeam(beam: BeamMesh, visible: boolean) {
    for (const mesh of [...beam.color, ...beam.white]) mesh.visible = visible
  }

  /**
   * Volumetric beam: a cone that starts at the lens aperture, its light falling off with
   * distance, with soft edges and a white-hot core, blended additively. The source itself is
   * not drawn; fixtures sit on the top edge of the layer's box.
   */
  private drawBeam(
    beam: BeamMesh,
    ox: number,
    oy: number,
    angle: number,
    length: number,
    halfAngle: number,
    aperture: number,
    color: number,
    alpha: number,
  ) {
    const ux = Math.cos(angle)
    const uy = Math.sin(angle)
    const nx = -uy
    const ny = ux
    const spreadRate = Math.tan(halfAngle)

    const positions = beam.geometry.positions
    for (let row = 0; row <= BEAM_ROWS; row++) {
      const along = beamRowDistance(row) * length
      const half = aperture + along * spreadRate
      const cx = ox + ux * along
      const cy = oy + uy * along
      positions.set([cx + nx * half, cy + ny * half, cx - nx * half, cy - ny * half], row * 4)
    }
    beam.geometry.getBuffer('aPosition').update()

    const strength = Math.max(0, alpha * BEAM_PROFILE_PEAK)
    const setPass = ([base, boost]: [Mesh, Mesh], tint: number) => {
      base.tint = tint
      boost.tint = tint
      base.alpha = Math.min(1, strength)
      boost.alpha = Math.min(1, Math.max(0, strength - 1))
      base.visible = strength > 0.002
      boost.visible = boost.alpha > 0.002
    }
    setPass(beam.color, color)
    setPass(beam.white, 0xffffff)

    // Wide scattered light in the haze (blurred layer): one flat cone faded along its length.
    const hazeAlpha = Math.min(1, alpha * HAZE_AMOUNT * 0.16)
    if (hazeAlpha < 0.002) return
    const w0 = aperture * 1.5
    const w1 = (aperture + length * spreadRate) * 1.5
    const endX = ox + ux * length
    const endY = oy + uy * length
    this.hazeGraphics
      .poly([
        ox + nx * w0, oy + ny * w0,
        endX + nx * w1, endY + ny * w1,
        endX - nx * w1, endY - ny * w1,
        ox - nx * w0, oy - ny * w0,
      ])
      .fill({
        texture: this.beamRamp,
        textureSpace: 'global',
        matrix: beamRampMatrix(ox, oy, angle, length),
        color,
        alpha: hazeAlpha,
      })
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
      || !safeGraphicsClear(this.topClip)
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
    // Beams start on the box's top edge; clip everything above it (the haze blur spreads
    // upward otherwise). Unbounded on the other sides so beams still leave the frame.
    const clipReach = length * 2
    this.topClip
      .rect(-clipReach, -halfH, clipReach * 2, clipReach + halfH)
      .fill({ color: 0xffffff })
    const oy = -halfH
    for (let i = 0; i < count; i++) {
      const f = this.fixtures[i]!
      const t = count === 1 ? 0.5 : i / (count - 1)
      const ox = (t - 0.5) * span
      // Mirror alternate fixtures so beams cross each other.
      const dir = i % 2 === 0 ? 1 : -1
      const phase = motionTime * f.sweepRate
      const swing =
        0.78 * Math.sin(phase + f.sweepPhase)
        + 0.22 * Math.sin(phase * 1.73 + f.sweepPhase2)
      const angle =
        Math.PI / 2
        + dir * swing * maxSwing
      const color = this.fixtureColor(layer, i, count, elapsed, speed, palette, f)
      this.drawBeam(this.beamMesh(i), ox, oy, angle, length, halfAngle, aperture, color, lightAlpha)
    }
    // Lights beyond the current count keep their meshes for later, hidden.
    for (let i = count; i < this.beamMeshes.length; i++) {
      const beam = this.beamMeshes[i]
      if (beam) this.showBeam(beam, false)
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
        || current === this.beams
        || current === this.core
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
    this.beamRamp.destroy(true)
    this.colorTexture.destroy(true)
    this.whiteTexture.destroy(true)
    for (const beam of this.beamMeshes) beam.geometry.destroy()
    this.beamMeshes = []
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
