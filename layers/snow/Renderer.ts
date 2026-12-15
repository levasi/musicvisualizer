import { BlurFilter, Container, Graphics, type FederatedPointerEvent } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import {
  SNOW_LAYER_DEFAULTS,
  SNOW_MAX_COUNT,
  clampSnowParam,
  type SnowLayer,
} from '@/layers/snow/model'
import { hexToRgb } from '~/features/audio/frequencyBands'
import { safeGraphicsClear } from '~/utils/pixiGraphics'

export interface SnowTransform {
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
  /** 1 = normal; includes audio / timeline modulation. */
  brightness: number
}

interface Flake {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  radius: number
  phase: number
  depth: number
  spin: number
  spinSpeed: number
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

function mixColor(base: number, toward: number, t: number): number {
  const br = (base >> 16) & 0xff
  const bg = (base >> 8) & 0xff
  const bb = base & 0xff
  const tr = (toward >> 16) & 0xff
  const tg = (toward >> 8) & 0xff
  const tb = toward & 0xff
  const r = Math.round(br + (tr - br) * t)
  const g = Math.round(bg + (tg - bg) * t)
  const b = Math.round(bb + (tb - bb) * t)
  return (r << 16) | (g << 8) | b
}

function snowMotion(speed: number): number {
  return 0.22 * (0.25 + speed * 1.75)
}

const SNOW_REFERENCE_MOTION = snowMotion(SNOW_LAYER_DEFAULTS.speed)

/**
 * Full-bleed snowfall overlay. Simulation is seeded from layer id
 * so preview and export stay aligned.
 */
export class PixiSnowRenderer {
  private readonly root: Container
  private readonly container: Container
  private readonly glowGraphics: Graphics
  private readonly graphics: Graphics
  private readonly glowBlur: BlurFilter
  private hitArea: Graphics | null = null
  private selectionBounds = { x: 0, y: 0, width: 1, height: 1 }
  private flakes: Flake[] = []
  private rng = mulberry32(1)
  private seedKey = ''
  private lastElapsed = 0
  private pointerDownHandler?: (event: FederatedPointerEvent) => void

  constructor(root: Container) {
    this.root = root
    this.container = new Container()
    this.glowGraphics = new Graphics()
    this.graphics = new Graphics()
    this.glowBlur = new BlurFilter({
      strength: 8,
      quality: 3,
      kernelSize: 5,
    })
    this.glowBlur.padding = 24
    this.glowGraphics.filters = null
    this.container.addChild(this.glowGraphics)
    this.container.addChild(this.graphics)
    this.root.addChild(this.container)
  }

  private ensurePool(seedKey: string) {
    if (this.seedKey === seedKey && this.flakes.length === SNOW_MAX_COUNT) return
    this.seedKey = seedKey
    this.rng = mulberry32(hashString(seedKey))
    this.flakes = Array.from({ length: SNOW_MAX_COUNT }, () => this.spawnFresh(true))
  }

  private spawnFresh(initial: boolean): Flake {
    const rand = this.rng
    return {
      x: rand(),
      y: initial ? rand() : -0.06 - rand() * 0.14,
      vx: (rand() - 0.5) * 0.2,
      vy: (rand() - 0.5) * 0.2,
      life: initial ? rand() * 3 : 0,
      maxLife: 2.4 + rand() * 4.2,
      radius: 0.25 + rand() * rand() * 1.55,
      phase: rand() * Math.PI * 2,
      depth: 0.15 + rand() * 0.85,
      spin: rand() * Math.PI * 2,
      spinSpeed: (rand() - 0.5) * 0.9,
    }
  }

  private respawn(p: Flake) {
    const rand = this.rng
    p.life = 0
    p.maxLife = 2.4 + rand() * 4.2
    p.radius = 0.25 + rand() * rand() * 1.55
    p.phase = rand() * Math.PI * 2
    p.depth = 0.15 + rand() * 0.85
    p.vx = (rand() - 0.5) * 0.25
    p.vy = (rand() - 0.5) * 0.25
    p.spin = rand() * Math.PI * 2
    p.spinSpeed = (rand() - 0.5) * 0.9
    p.x = rand() * 1.2 - 0.1
    p.y = -0.06 - rand() * 0.14
  }

  private drawSnowflake(
    px: number,
    py: number,
    radius: number,
    rotation: number,
    color: number,
    alpha: number,
    glowAmt: number,
    detailed: boolean,
  ) {
    if (glowAmt > 0.001) {
      const glowRadius = radius * (1.8 + glowAmt * 1.2)
      const glowStrength = alpha * glowAmt
      this.glowGraphics
        .circle(px, py, glowRadius)
        .fill({ color, alpha: glowStrength * 0.42 })
      this.glowGraphics
        .circle(px, py, glowRadius * 0.55)
        .fill({ color, alpha: glowStrength * 0.28 })
    }
    this.graphics.circle(px, py, radius * 0.72).fill({ color, alpha: alpha * 0.55 })
    this.graphics.circle(px, py, radius * 0.38).fill({ color: 0xffffff, alpha: alpha * 0.85 })

    if (!detailed || radius < 1.6) return

    const arm = radius * 1.55
    const tip = radius * 0.55
    for (let i = 0; i < 6; i++) {
      const a = rotation + (i * Math.PI) / 3
      const cos = Math.cos(a)
      const sin = Math.sin(a)
      const x1 = px + cos * arm
      const y1 = py + sin * arm
      this.graphics
        .moveTo(px, py)
        .lineTo(x1, y1)
        .stroke({ width: Math.max(0.7, radius * 0.22), color, alpha: alpha * 0.7, cap: 'round' })

      const bx = px + cos * arm * 0.58
      const by = py + sin * arm * 0.58
      const ortho = a + Math.PI / 2
      this.graphics
        .moveTo(bx - Math.cos(ortho) * tip, by - Math.sin(ortho) * tip)
        .lineTo(bx + Math.cos(ortho) * tip, by + Math.sin(ortho) * tip)
        .stroke({ width: Math.max(0.55, radius * 0.16), color, alpha: alpha * 0.55, cap: 'round' })
    }
  }

  update(
    layer: SnowLayer,
    size: EngineSize,
    elapsed: number,
    transform: SnowTransform,
  ) {
    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)
    const halfW = viewW * 0.5
    const halfH = viewH * 0.5

    this.ensurePool(layer.id)

    const density = clampSnowParam('density', transform.density)
    const sizeAmt = clampSnowParam('size', transform.size)
    const speedAmt = clampSnowParam('speed', transform.speed)
    const wind = clampSnowParam('wind', layer.wind)
    const swayAmt = clampSnowParam('sway', layer.sway)
    const glowAmt = clampSnowParam('glow', layer.glow)
    const brightness = clampSnowParam('brightness', transform.brightness)
    if (glowAmt > 0.001) {
      this.glowBlur.strength = 4 + glowAmt * 14
      this.glowGraphics.filters = [this.glowBlur]
    } else {
      this.glowGraphics.filters = null
    }

    const activeCount = Math.round(density * SNOW_MAX_COUNT)
    const dt = Math.min(0.05, Math.max(0, elapsed - this.lastElapsed))
    this.lastElapsed = elapsed

    const motion = snowMotion(speedAmt)
    const windForce = wind * 0.55
    // Lifetimes are tuned for the default speed; age flakes at the same rate they
    // fall so slow snow travels just as far before fading instead of dying early.
    const lifeRate = motion / SNOW_REFERENCE_MOTION

    for (let i = 0; i < activeCount; i++) {
      const p = this.flakes[i]!
      const depthSpeed = 0.55 + p.depth * 0.9
      const flutter =
        (
          Math.sin(elapsed * (0.55 + p.phase * 0.15) + p.phase) * 0.11
          + Math.sin(elapsed * (1.35 + p.depth) + p.phase * 2.1) * 0.045
        )
        * swayAmt
        * 2.45
      p.vy = motion * (0.35 + p.depth * 0.55) * (0.75 + depthSpeed * 0.2)
      p.vx = windForce * (0.45 + p.depth * 0.4) + flutter
      p.spin += p.spinSpeed * dt * (0.35 + speedAmt)

      p.x += p.vx * dt
      p.y += p.vy * dt
      p.life += dt * lifeRate

      const out =
        p.x < -0.12
        || p.x > 1.12
        || p.y < -0.12
        || p.y > 1.12
        || p.life >= p.maxLife
      if (out) this.respawn(p)
    }

    if (!safeGraphicsClear(this.glowGraphics) || !safeGraphicsClear(this.graphics)) {
      this.container.visible = false
      return
    }

    const [cr, cg, cb] = hexToRgb(layer.color)
    const baseColor = (cr << 16) | (cg << 8) | cb
    const snowColor = mixColor(baseColor, 0xf5fbff, 0.55)

    const layerScale =
      transform.scale * Math.max(transform.scaleX ?? 1, transform.scaleY ?? 1)
    const baseRadius = Math.max(
      0.6,
      Math.min(viewW, viewH) * 0.0058 * (0.35 + sizeAmt * 1.8) * layerScale,
    )
    const cx = halfW + transform.offsetX * halfW
    const cy = halfH + transform.offsetY * halfH

    this.container.visible = true
    this.container.zIndex = transform.zIndex
    this.container.position.set(cx, cy)
    this.container.rotation = (transform.rotation * Math.PI) / 180
    const opacity = Math.min(1, transform.opacity)
    this.glowGraphics.alpha = opacity
    this.graphics.alpha = opacity

    for (let i = 0; i < activeCount; i++) {
      const p = this.flakes[i]!
      const lifeT = Math.min(1, p.life / Math.max(0.001, p.maxLife))
      const fadeIn = Math.min(1, lifeT * 2.2)
      const fadeOut = lifeT > 0.88 ? 1 - (lifeT - 0.88) / 0.12 : 1
      const alpha = fadeIn * fadeOut * (0.35 + p.depth * 0.55) * (0.55 + p.depth * 0.45)

      const px = (p.x - 0.5) * viewW
      const py = (p.y - 0.5) * viewH
      const radius = baseRadius * p.radius * 1.45 * (0.55 + p.depth * 0.95)

      this.drawSnowflake(
        px,
        py,
        radius,
        p.spin,
        snowColor,
        Math.min(1, alpha * brightness),
        glowAmt * brightness,
        p.depth > 0.45 && p.radius > 0.55,
      )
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
        || current === this.glowGraphics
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
    this.glowGraphics.filters = null
    try {
      this.glowBlur.destroy()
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
