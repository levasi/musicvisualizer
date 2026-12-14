import {
  CanvasSource,
  Container,
  Rectangle,
  Sprite,
  Texture,
  type FederatedPointerEvent,
} from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import type { SpectrogramLayer } from '@/layers/spectrogram/model'
import {
  SPECTROGRAM_BINS,
  SPECTROGRAM_ROWS,
  SpectrogramRowShaper,
  buildSpectrogramBinMap,
  pushSpectrogramRows,
  spectrogramRowStep,
  type SpectrogramBinMap,
} from '@/layers/spectrogram/spectrogramData'
import type { SpectrogramField3D } from '@/layers/spectrogram/field3d'

export interface SpectrogramTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
}

export interface SpectrogramFftContext {
  sampleRate: number
  fftSize: number
}

/**
 * Pixel budget of the 3D canvas. Rendered at 1 canvas pixel per layout pixel (no devicePixelRatio:
 * the field is soft, and each new frame is copied into Pixi's context). Covers a 1080p
 * export at full size; bigger boxes render smaller and are scaled up.
 */
const CANVAS_MAX_PIXELS = 1920 * 1080
/** Canvas sizes snap to this step so small size changes don't reallocate the GPU buffers. */
const CANVAS_SIZE_STEP = 32

type Field3DModule = typeof import('@/layers/spectrogram/field3d')
let field3dModule: Field3DModule | null = null
let field3dLoad: Promise<Field3DModule> | null = null

/** three.js is large: fetch the field only once a spectrogram layer exists. */
function loadField3D(): Promise<Field3DModule> {
  field3dLoad ??= import('@/layers/spectrogram/field3d')
    .then((mod) => (field3dModule = mod))
    .catch((err: unknown) => {
      field3dLoad = null
      throw err
    })
  return field3dLoad
}

/**
 * Pixi side of the 3D spectrogram. Keeps the history (pinned to song time, so preview and
 * export match) and shows the three.js field's canvas as a sprite texture.
 */
export class PixiSpectrogramRenderer {
  private readonly root: Container
  private readonly container: Container
  private readonly sprite: Sprite
  private field: SpectrogramField3D | null = null
  private texture: Texture<CanvasSource> | null = null
  private readonly history = new Uint8Array(SPECTROGRAM_BINS * SPECTROGRAM_ROWS)
  private readonly shaper = new SpectrogramRowShaper()
  private prevRow: number | null = null
  private binMap: SpectrogramBinMap | null = null
  private binMapKey = ''
  /** Something the field draws changed since its last render. */
  private dirty = true
  private lastRenderKey = ''
  private disposed = false
  private selectionBounds = { x: 0, y: 0, width: 1, height: 1 }
  private pointerDownHandler?: (event: FederatedPointerEvent) => void
  private interactionEnabled = false
  private invalidate: (() => void) | null = null
  /** Resolves once the three.js module is loaded (or failed), so export can wait for it. */
  readonly ready: Promise<void>

  constructor(root: Container) {
    this.root = root
    this.container = new Container()
    this.container.eventMode = 'none'
    this.sprite = new Sprite(Texture.EMPTY)
    this.sprite.anchor.set(0.5)
    this.sprite.eventMode = 'none'
    this.container.addChild(this.sprite)
    this.root.addChild(this.container)
    this.ready = this.requestField3D()
  }

  private requestField3D(): Promise<void> {
    return loadField3D()
      .then(() => {
        if (!this.disposed) this.invalidate?.()
      })
      .catch(() => {
        /* chunk failed: the layer stays blank; drawField retries on a later frame */
      })
  }

  /** Repaint request once the 3D module has loaded (the canvas may be idle). */
  setInvalidateHandler(handler: (() => void) | null) {
    this.invalidate = handler
  }

  update(
    layer: SpectrogramLayer,
    size: EngineSize,
    frequencyData: Uint8Array | null,
    fft: SpectrogramFftContext | null,
    timeSec: number,
    transform: SpectrogramTransform,
  ) {
    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)
    const boxW = Math.max(8, viewW * layer.width * transform.scale * (transform.scaleX ?? 1))
    const boxH = Math.max(8, viewH * layer.height * transform.scale * (transform.scaleY ?? 1))
    const cx = viewW * 0.5 + transform.offsetX * viewW * 0.5
    const cy = viewH * 0.5 + transform.offsetY * viewH * 0.5

    this.advance(layer, frequencyData, fft, timeSec)
    // Render at the un-animated box size: audio/timed `scale` only stretches the sprite,
    // so it never resizes (and reallocates) the 3D canvas.
    const baseW = Math.max(8, viewW * layer.width * (transform.scaleX ?? 1))
    const baseH = Math.max(8, viewH * layer.height * (transform.scaleY ?? 1))
    if (transform.opacity > 0) this.drawField(layer, baseW, baseH)

    this.container.zIndex = transform.zIndex
    this.container.position.set(cx, cy)
    this.container.rotation = (transform.rotation * Math.PI) / 180
    this.sprite.alpha = Math.min(1, Math.max(0, transform.opacity))
    this.sprite.width = boxW
    this.sprite.height = boxH

    this.selectionBounds = { x: cx - boxW / 2, y: cy - boxH / 2, width: boxW, height: boxH }
    this.syncHitArea(boxW, boxH)
  }

  /** Push history rows for the song time that passed since the last frame. */
  private advance(
    layer: SpectrogramLayer,
    frequencyData: Uint8Array | null,
    fft: SpectrogramFftContext | null,
    timeSec: number,
  ) {
    if (!fft || !Number.isFinite(timeSec)) return
    const key = `${fft.sampleRate}|${fft.fftSize}`
    if (key !== this.binMapKey || !this.binMap) {
      this.binMapKey = key
      this.binMap = buildSpectrogramBinMap(SPECTROGRAM_BINS, fft.sampleRate, fft.fftSize)
    }

    const step = spectrogramRowStep(this.prevRow, timeSec)
    this.prevRow = step.row
    if (step.reset) {
      this.history.fill(0)
      this.shaper.reset()
      this.dirty = true
      return
    }
    if (step.advance === 0) return
    const row = this.shaper.next(frequencyData, this.binMap, layer.floor, layer.gain)
    this.dirty = pushSpectrogramRows(this.history, row, step.advance) || this.dirty
  }

  private drawField(layer: SpectrogramLayer, boxW: number, boxH: number) {
    if (!this.field) {
      if (!field3dModule) {
        void this.requestField3D()
        return
      }
      this.field = new field3dModule.SpectrogramField3D()
      this.texture = new Texture({ source: new CanvasSource({ resource: this.field.canvas }) })
      this.sprite.texture = this.texture
      this.dirty = true
    }

    const fit = Math.min(1, Math.sqrt(CANVAS_MAX_PIXELS / (boxW * boxH)))
    const snap = (v: number) => Math.max(CANVAS_SIZE_STEP, Math.round(v / CANVAS_SIZE_STEP) * CANVAS_SIZE_STEP)
    const pxW = snap(boxW * fit)
    const pxH = snap(boxH * fit)
    const renderKey = `${pxW}x${pxH}|${layer.background}`
    if (!this.dirty && renderKey === this.lastRenderKey) return

    if (renderKey !== this.lastRenderKey) {
      // Match the texture source to the canvas before drawing: resizing a WebGL canvas clears it.
      this.texture!.source.resize(pxW, pxH)
    }
    this.field.setHistory(this.history)
    this.field.render(pxW, pxH, layer.background)
    this.texture!.source.update()
    this.lastRenderKey = renderKey
    this.dirty = false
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
    this.container.interactiveChildren = false
    this.container.cursor = 'move'
    const { width, height } = this.selectionBounds
    if (width > 0 && height > 0) this.syncHitArea(width, height)
  }

  getContainer(): Container {
    return this.container
  }

  containsTarget(node: Container | null): boolean {
    let current: Container | null = node
    while (current) {
      if (current === this.container || current === this.sprite) return true
      if (current === this.container.parent) break
      current = current.parent
    }
    return false
  }

  getBoundsRect() {
    return { ...this.selectionBounds }
  }

  dispose() {
    this.disposed = true
    this.setPointerDownHandler(null)
    this.root.removeChild(this.container)
    this.sprite.destroy()
    // Frees Pixi's GPU copy; the canvas element itself belongs to the field.
    this.texture?.destroy(true)
    this.field?.dispose()
    this.field = null
    this.container.destroy()
  }
}
