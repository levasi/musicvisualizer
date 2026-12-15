import { Container, Graphics, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import { MIST_MAX_COUNT, clampMistParam, type MistLayer } from '@/layers/mist/model'
import { hexToRgb } from '~/features/audio/frequencyBands'
import { safeGraphicsClear } from '~/utils/pixiGraphics'

export interface MistTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
  /** 1 = normal; includes audio / timeline modulation. */
  thickness: number
}

interface Puff {
  /** Start x in normalized wrap space. */
  x0: number
  /** 0 = bottom of the band, 1 = top. */
  band: number
  radius: number
  stretch: number
  depth: number
  phase: number
  drift: number
  alpha: number
}

/** Gradient texture resolution; sprites are scaled up, the falloff keeps them smooth. */
const PUFF_TEXTURE_SIZE = 128
/** Horizontal margin (normalized) so puffs wrap off-screen instead of popping. */
const WRAP_MARGIN = 0.65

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

function wrap(value: number, span: number): number {
  return ((value % span) + span) % span
}

function createPuffTexture(softness: number): Texture {
  const canvas = document.createElement('canvas')
  canvas.width = PUFF_TEXTURE_SIZE
  canvas.height = PUFF_TEXTURE_SIZE
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const c = PUFF_TEXTURE_SIZE / 2
    const gradient = ctx.createRadialGradient(c, c, 0, c, c, c)
    // Softer = the solid core shrinks and the falloff stretches to the edge.
    const core = 0.38 * (1 - softness)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(core, 'rgba(255,255,255,0.85)')
    gradient.addColorStop(core + (1 - core) * 0.45, 'rgba(255,255,255,0.32)')
    gradient.addColorStop(core + (1 - core) * 0.75, 'rgba(255,255,255,0.08)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, PUFF_TEXTURE_SIZE, PUFF_TEXTURE_SIZE)
  }
  return Texture.from(canvas)
}

/**
 * Full-bleed drifting fog. Puffs are seeded from the layer id and their positions
 * are a pure function of elapsed time, so preview, seeking and export stay aligned.
 */
export class PixiMistRenderer {
  private readonly root: Container
  private readonly container: Container
  private readonly puffLayer: Container
  private hitArea: Graphics | null = null
  private selectionBounds = { x: 0, y: 0, width: 1, height: 1 }
  private puffs: Puff[] = []
  private sprites: Sprite[] = []
  private seedKey = ''
  private texture: Texture | null = null
  private textureSoftness = -1
  private pointerDownHandler?: (event: FederatedPointerEvent) => void

  constructor(root: Container) {
    this.root = root
    this.container = new Container()
    this.puffLayer = new Container()
    this.container.addChild(this.puffLayer)
    this.root.addChild(this.container)
  }

  private ensureTexture(softness: number) {
    // Quantize so dragging the slider doesn't rebuild the texture every frame.
    const key = Math.round(softness * 20) / 20
    if (this.texture && key === this.textureSoftness) return
    const previous = this.texture
    this.texture = createPuffTexture(key)
    this.textureSoftness = key
    for (const sprite of this.sprites) sprite.texture = this.texture
    previous?.destroy(true)
  }

  private ensurePool(seedKey: string) {
    if (this.seedKey === seedKey && this.puffs.length === MIST_MAX_COUNT) return
    this.seedKey = seedKey
    const rand = mulberry32(hashString(seedKey))
    this.puffs = Array.from({ length: MIST_MAX_COUNT }, () => ({
      x0: rand() * (1 + WRAP_MARGIN * 2),
      band: Math.pow(rand(), 1.4),
      radius: 0.55 + rand() * 0.9,
      stretch: 1.5 + rand() * 1.4,
      depth: 0.2 + rand() * 0.8,
      phase: rand() * Math.PI * 2,
      drift: (rand() - 0.5) * 0.4,
      alpha: 0.35 + rand() * 0.65,
    }))
    // Far → near so closer, faster puffs paint over the distant haze.
    this.puffs.sort((a, b) => a.depth - b.depth)

    for (const sprite of this.sprites) sprite.destroy()
    this.puffLayer.removeChildren()
    this.sprites = this.puffs.map(() => {
      const sprite = new Sprite(this.texture ?? Texture.WHITE)
      sprite.anchor.set(0.5)
      sprite.eventMode = 'none'
      this.puffLayer.addChild(sprite)
      return sprite
    })
  }

  update(layer: MistLayer, size: EngineSize, elapsed: number, transform: MistTransform) {
    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)
    const halfW = viewW * 0.5
    const halfH = viewH * 0.5

    this.ensureTexture(clampMistParam('softness', layer.softness))
    this.ensurePool(layer.id)

    const density = clampMistParam('density', layer.density)
    const sizeAmt = clampMistParam('size', layer.size)
    const speedAmt = clampMistParam('speed', layer.speed)
    const wind = clampMistParam('wind', layer.wind)
    const height = clampMistParam('height', layer.height)
    const thickness = clampMistParam('thickness', transform.thickness)

    const [cr, cg, cb] = hexToRgb(layer.color)
    const tint = (cr << 16) | (cg << 8) | cb

    const layerScale =
      transform.scale * Math.max(transform.scaleX ?? 1, transform.scaleY ?? 1)
    const baseRadius = Math.min(viewW, viewH) * (0.12 + sizeAmt * 0.5) * layerScale
    const motion = 0.012 + speedAmt * 0.11
    const span = 1 + WRAP_MARGIN * 2
    // Band of the frame the fog occupies, measured up from the bottom edge.
    const bandHeight = 0.18 + height * 0.92
    const activeCount = density > 0 ? Math.max(1, Math.round(density * MIST_MAX_COUNT)) : 0

    for (let i = 0; i < this.sprites.length; i++) {
      const sprite = this.sprites[i]!
      const p = this.puffs[i]!
      // Spread active puffs evenly across depth instead of keeping only the far ones.
      const active = activeCount > 0 && (i * activeCount) % MIST_MAX_COUNT < activeCount
      if (!active) {
        sprite.visible = false
        continue
      }

      const depthSpeed = 0.4 + p.depth * 0.9
      const vx = motion * depthSpeed * (wind + p.drift * (1 - Math.abs(wind) * 0.6))
      const x = wrap(p.x0 + vx * elapsed, span) - WRAP_MARGIN
      const bob = Math.sin(elapsed * motion * 6 + p.phase) * 0.025
      const y = 1.04 - p.band * bandHeight + bob

      // Slow breathing so the haze churns even with no wind.
      const breathe = 0.78 + 0.22 * Math.sin(elapsed * (0.18 + motion * 2) + p.phase * 1.7)
      const radius = baseRadius * p.radius * (0.65 + p.depth * 0.55) * (0.92 + breathe * 0.12)
      const scale = (radius * 2) / PUFF_TEXTURE_SIZE

      sprite.visible = true
      sprite.position.set((x - 0.5) * viewW, (y - 0.5) * viewH)
      sprite.scale.set(scale * p.stretch, scale)
      sprite.tint = tint
      sprite.alpha = Math.min(1, p.alpha * (0.1 + p.depth * 0.14) * breathe * thickness)
    }

    this.container.visible = true
    this.container.zIndex = transform.zIndex
    const cx = halfW + transform.offsetX * halfW
    const cy = halfH + transform.offsetY * halfH
    this.container.position.set(cx, cy)
    this.container.rotation = (transform.rotation * Math.PI) / 180
    this.puffLayer.alpha = Math.min(1, transform.opacity)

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
        || current === this.puffLayer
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
    this.sprites = []
    this.texture?.destroy(true)
    this.texture = null
  }
}
