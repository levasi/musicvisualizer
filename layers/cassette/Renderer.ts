import {
  Container,
  Graphics,
  ImageSource,
  Sprite,
  Text,
  Texture,
  type FederatedPointerEvent,
  type TextStyleFontWeight,
} from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import type { AudioReactiveState } from '~/types/visualizer'
import {
  CASSETTE_LAYER_DEFAULTS,
  clampCassetteLabel,
  clampCassetteParam,
  resolveCassetteStyleId,
  type CassetteLayer,
} from '@/layers/cassette/model'
import { cassetteSvgSource, resolveCassetteStyle } from '@/layers/cassette/styles'
import { ensureGoogleFontLoaded } from '~/utils/designFonts'
import { safeGraphicsClear } from '~/utils/pixiGraphics'
import { toColorInputValue } from '~/utils/colorInput'

export interface CassetteTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
}

export type CassetteLabelTransformPatch = {
  titleOffsetX?: number
  titleOffsetY?: number
  authorOffsetX?: number
  authorOffsetY?: number
}

/** Native SVG view size from the extracted artwork. */
const ART_W = 141
const ART_H = 89
/** Default hub pivots in art-local space (viewBox-relative). */
const DEFAULT_LEFT_PIVOT = { x: 40.9995, y: 41 }
const DEFAULT_RIGHT_PIVOT = { x: 99.9995, y: 41 }
/** Bake density for the exact SVG. */
const BAKE_SCALE = 5
/** Extra art-space padding around each baked hub so antialiased edges survive rotation. */
const HUB_BAKE_PAD = 1
/** Sticker writing baselines in art-local space (centered sprite). */
const AUTHOR_BASE = { x: -ART_W / 2 + 34, y: -ART_H / 2 + 13.9 }
const TITLE_BASE = { x: -ART_W / 2 + 34, y: -ART_H / 2 + 20.9 }
/** Handwritten sticker ink — matches the curated Caveat option used by text layers. */
const LABEL_FONT = '"Caveat", "Segoe Print", "Comic Sans MS", cursive'
const LABEL_FONT_QUERY = 'Caveat:wght@400;500;600;700'
/** Match layer selection chrome in PixiTextLayerTransform. */
const LABEL_BOX_COLOR = 0xa78bfa
const LABEL_HIT_PAD_X = 3
const LABEL_HIT_PAD_Y = 2.5
const LABEL_MIN_HIT_W = 28
const LABEL_MIN_HIT_H = 8
/** Text is drawn in tiny art-space px then scaled with the cassette — keep a high canvas resolution. */
const LABEL_MIN_RESOLUTION = 4
const LABEL_MAX_RESOLUTION = 12

type HubPivots = {
  left: { x: number; y: number }
  right: { x: number; y: number }
}

type WheelSide = 'left' | 'right'

type BakePlan = {
  body: string
  /** `size` is the raster size in viewBox units; `drawSize` / x / y are art-local. */
  wheels: Record<WheelSide, { svg: string; size: number; drawSize: number; x: number; y: number }>
}

type BakedTextures = {
  body: Texture
  left: Texture
  right: Texture
}

type LabelKind = 'title' | 'author'

type LabelDrag = {
  which: LabelKind
  pointerId: number
  startLocalX: number
  startLocalY: number
  startOffsetX: number
  startOffsetY: number
  canvas: HTMLCanvasElement | null
  viewW: number
  viewH: number
}

type LabelHandle = {
  kind: LabelKind
  root: Container
  hit: Graphics
  border: Graphics
  text: Text
}

function parseHubPivots(svgText: string): HubPivots {
  const comment = svgText.match(
    /cassette-hubs\s+left="([\d.]+),([\d.]+)"\s+right="([\d.]+),([\d.]+)"/,
  )
  if (comment) {
    return {
      left: { x: Number(comment[1]), y: Number(comment[2]) },
      right: { x: Number(comment[3]), y: Number(comment[4]) },
    }
  }
  return { left: { ...DEFAULT_LEFT_PIVOT }, right: { ...DEFAULT_RIGHT_PIVOT } }
}

function destroyTexture(texture: Texture | null | undefined) {
  if (!texture || texture === Texture.EMPTY) return
  try {
    texture.destroy(true)
  } catch {
    /* already gone */
  }
}

/**
 * Exact cassette SVG, rasterized once per style into three sprites:
 * the body (hubs removed) plus one sprite per hub. Hubs are the top-most
 * shapes in every cassette SVG, so spinning them as Pixi sprites keeps the
 * exact z-order without re-rasterizing the SVG every few degrees.
 * Label text is live Pixi text so it can be dragged independently.
 */
export class PixiCassetteRenderer {
  private readonly root: Container
  private readonly container: Container
  private readonly sprite: Sprite
  private readonly leftWheel: Sprite
  private readonly rightWheel: Sprite
  private readonly authorLabel: LabelHandle
  private readonly titleLabel: LabelHandle
  private hitArea: Graphics | null = null
  private selectionBounds = { x: 0, y: 0, width: 1, height: 1 }
  private pointerDownHandler?: (event: FederatedPointerEvent) => void
  private labelTransformHandler?: (patch: CassetteLabelTransformPatch) => void
  private invalidateHandler?: () => void

  private loadedStyleId: string | null = null
  private loadedSourceKey: string | null = null
  private failedStyleId: string | null = null
  private loadGeneration = 0
  private pendingBake: Promise<void> | null = null
  /** When a style swap lands during an in-flight bake, force a rebake after. */
  private bakeStyleDirty = false

  private baseSvgText: string | null = null
  private pivots: HubPivots = {
    left: { ...DEFAULT_LEFT_PIVOT },
    right: { ...DEFAULT_RIGHT_PIVOT },
  }

  private titleOffsetX = 0
  private titleOffsetY = 0
  private authorOffsetX = 0
  private authorOffsetY = 0
  private labelDrag: LabelDrag | null = null
  private labelWindowBound = false
  private labelsInteractive = false
  private labelsLocked = false
  private labelColor: string | null = null
  private cassetteSelected = false
  private focusedLabel: LabelKind | null = null
  private lastViewW = 1
  private lastViewH = 1

  constructor(root: Container) {
    this.root = root
    this.container = new Container()
    this.container.sortableChildren = true
    this.sprite = new Sprite(Texture.EMPTY)
    this.sprite.anchor.set(0.5)
    // Sprite must not steal hits from the full-cassette drag target underneath.
    this.sprite.eventMode = 'none'
    this.sprite.zIndex = 0
    this.leftWheel = this.createWheelSprite()
    this.rightWheel = this.createWheelSprite()

    ensureGoogleFontLoaded(LABEL_FONT_QUERY)
    void document.fonts?.load(`700 8px ${LABEL_FONT}`).then(() => {
      this.syncLabelInteractivity()
      this.invalidateHandler?.()
    })

    // Author name sits on the primary sticker line; title on the secondary line.
    // Caveat reads a bit smaller than mono at the same px — bump sizes slightly.
    this.authorLabel = this.createLabelHandle('author', 7.2, '700', 0.15)
    this.titleLabel = this.createLabelHandle('title', 6.2, '500', 0.1)
    this.authorLabel.root.zIndex = 2
    this.titleLabel.root.zIndex = 2

    this.container.addChild(this.sprite)
    this.container.addChild(this.leftWheel)
    this.container.addChild(this.rightWheel)
    this.container.addChild(this.authorLabel.root)
    this.container.addChild(this.titleLabel.root)
    this.root.addChild(this.container)
  }

  private createWheelSprite(): Sprite {
    const wheel = new Sprite(Texture.EMPTY)
    wheel.anchor.set(0.5)
    wheel.eventMode = 'none'
    // Above the body, below the drag hit area and label chrome.
    wheel.zIndex = 0.5
    wheel.visible = false
    return wheel
  }

  private createLabelHandle(
    kind: LabelKind,
    fontSize: number,
    fontWeight: TextStyleFontWeight,
    letterSpacing: number,
  ): LabelHandle {
    const root = new Container()
    root.eventMode = 'passive'
    root.sortableChildren = true

    const hit = new Graphics()
    hit.alpha = 0.001
    hit.eventMode = 'static'
    hit.cursor = 'move'
    hit.zIndex = 2

    const border = new Graphics()
    border.eventMode = 'none'
    border.visible = false
    border.zIndex = 1

    const text = new Text({
      text: '',
      resolution: LABEL_MIN_RESOLUTION,
      autoGenerateMipmaps: true,
      textureStyle: { scaleMode: 'linear' },
      style: {
        fontFamily: LABEL_FONT,
        fontSize,
        fontWeight,
        fill: 0x12181c,
        letterSpacing,
      },
    })
    text.anchor.set(0, 0.75)
    text.eventMode = 'none'
    text.alpha = 0.92
    text.zIndex = 0

    root.addChild(text)
    root.addChild(border)
    root.addChild(hit)
    hit.on('pointerdown', (event) => this.onLabelPointerDown(kind, event))

    return { kind, root, hit, border, text }
  }

  private ensureStyle(styleId: string) {
    const resolved = resolveCassetteStyleId(styleId)
    if (this.failedStyleId === resolved) return

    const style = resolveCassetteStyle(resolved)
    let svgText: string
    try {
      svgText = cassetteSvgSource(style)
    } catch {
      this.failedStyleId = resolved
      return
    }

    // Reload when bundled SVG markup changes (HMR / asset fixes).
    const sourceKey = `${resolved}:${svgText.length}:${svgText.slice(0, 64)}:${svgText.slice(-64)}`
    if (this.loadedStyleId === resolved && this.loadedSourceKey === sourceKey) return

    // Accept the style immediately even if a hub bake is in flight — bump
    // generation so the stale raster is discarded, then rebake.
    this.loadGeneration += 1
    this.baseSvgText = svgText
    this.pivots = parseHubPivots(svgText)
    this.loadedStyleId = resolved
    this.loadedSourceKey = sourceKey
    this.failedStyleId = null
    this.bakeStyleDirty = true
    if (this.pendingBake) return
    this.queueBake(true)
  }

  /** Split the SVG into a hub-less body and one tightly-cropped SVG per hub. */
  private buildBakePlan(): BakePlan | null {
    const base = this.baseSvgText
    if (!base) return null

    const doc = new DOMParser().parseFromString(base, 'image/svg+xml')
    const svg = doc.documentElement
    const viewBox = (svg.getAttribute('viewBox') ?? '')
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    const minX = Number.isFinite(viewBox[0]) ? viewBox[0]! : 0
    const minY = Number.isFinite(viewBox[1]) ? viewBox[1]! : 0
    const vbW = viewBox[2]! > 0 ? viewBox[2]! : ART_W
    const vbH = viewBox[3]! > 0 ? viewBox[3]! : ART_H
    // Mirror the default preserveAspectRatio (xMidYMid meet) the body raster
    // gets — a few artworks have a viewBox a hair taller than ART_H.
    const fit = Math.min(ART_W / vbW, ART_H / vbH)
    const fitX = (ART_W - vbW * fit) / 2
    const fitY = (ART_H - vbH * fit) / 2
    const serializer = new XMLSerializer()

    const wheels = {} as BakePlan['wheels']
    for (const side of ['left', 'right'] as const) {
      const group = doc.getElementById(`wheel-${side}`)
      const fallback = this.pivots[side]
      const cx = Number(group?.getAttribute('data-cx') ?? fallback.x + minX)
      const cy = Number(group?.getAttribute('data-cy') ?? fallback.y + minY)

      // Path data is absolute M/L/C/Z, so coordinate pairs (incl. control
      // points) bound the hub — use the farthest one as its radius.
      let radius = 0
      group?.querySelectorAll('path').forEach((path) => {
        const nums = (path.getAttribute('d') ?? '').match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []
        for (let i = 0; i + 1 < nums.length; i += 2) {
          radius = Math.max(radius, Math.hypot(Number(nums[i]) - cx, Number(nums[i + 1]) - cy))
        }
      })
      const half = Math.ceil(radius + HUB_BAKE_PAD)
      const size = half * 2
      const inner = group ? serializer.serializeToString(group) : ''
      wheels[side] = {
        svg:
          `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" ` +
          `viewBox="${cx - half} ${cy - half} ${size} ${size}" overflow="hidden">${inner}</svg>`,
        size,
        drawSize: size * fit,
        // Hub centre in the centred art-local space the sprites live in.
        x: fitX + (cx - minX) * fit - ART_W / 2,
        y: fitY + (cy - minY) * fit - ART_H / 2,
      }
      group?.remove()
    }

    svg.setAttribute('width', String(ART_W))
    svg.setAttribute('height', String(ART_H))
    return { body: serializer.serializeToString(svg), wheels }
  }

  private async rasterize(svgMarkup: string, width: number, height: number): Promise<Texture> {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml' })
    const objectUrl = URL.createObjectURL(blob)
    try {
      const image = new Image()
      image.decoding = 'async'
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('Cassette SVG decode failed'))
        image.src = objectUrl
      })
      await image.decode().catch(() => undefined)

      const canvasW = Math.ceil(width * BAKE_SCALE)
      const canvasH = Math.ceil(height * BAKE_SCALE)
      const canvas = document.createElement('canvas')
      canvas.width = canvasW
      canvas.height = canvasH
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('No 2d context')
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.clearRect(0, 0, canvasW, canvasH)
      ctx.drawImage(image, 0, 0, canvasW, canvasH)

      const source = new ImageSource({
        resource: canvas,
        resolution: BAKE_SCALE,
        alphaMode: 'premultiply-alpha-on-upload',
      })
      return new Texture({ source })
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  }

  private async bakeAll(plan: BakePlan): Promise<BakedTextures> {
    const results = await Promise.allSettled([
      this.rasterize(plan.body, ART_W, ART_H),
      this.rasterize(plan.wheels.left.svg, plan.wheels.left.size, plan.wheels.left.size),
      this.rasterize(plan.wheels.right.svg, plan.wheels.right.size, plan.wheels.right.size),
    ])
    const textures = results.map((r) => (r.status === 'fulfilled' ? r.value : null))
    const failure = results.find((r) => r.status === 'rejected')
    if (failure) {
      textures.forEach((t) => destroyTexture(t))
      throw (failure as PromiseRejectedResult).reason
    }
    return { body: textures[0]!, left: textures[1]!, right: textures[2]! }
  }

  /** Rasterize the current style once; hub spin afterwards is pure sprite rotation. */
  private queueBake(force = false) {
    if (!this.baseSvgText) return
    if (this.pendingBake) return
    if (!this.bakeStyleDirty && !force) return

    const plan = this.buildBakePlan()
    if (!plan) return

    const generation = this.loadGeneration
    this.bakeStyleDirty = false
    this.pendingBake = this.bakeAll(plan)
      .then((baked) => {
        if (generation !== this.loadGeneration) {
          destroyTexture(baked.body)
          destroyTexture(baked.left)
          destroyTexture(baked.right)
          return
        }
        this.swapTexture(this.sprite, baked.body)
        for (const side of ['left', 'right'] as const) {
          const wheel = side === 'left' ? this.leftWheel : this.rightWheel
          const info = plan.wheels[side]
          this.swapTexture(wheel, baked[side])
          wheel.position.set(info.x, info.y)
          wheel.width = info.drawSize
          wheel.height = info.drawSize
          wheel.visible = true
        }
        this.invalidateHandler?.()
      })
      .catch(() => {
        if (generation !== this.loadGeneration) return
        this.failedStyleId = this.loadedStyleId
        this.loadedStyleId = null
        this.baseSvgText = null
      })
      .finally(() => {
        this.pendingBake = null
        // A style swap may have landed while we were baking.
        if (this.baseSvgText && this.bakeStyleDirty) this.queueBake(true)
      })
  }

  private swapTexture(sprite: Sprite, texture: Texture) {
    const prev = sprite.texture
    sprite.texture = texture
    destroyTexture(prev)
  }

  private labelFor(kind: LabelKind): LabelHandle {
    return kind === 'title' ? this.titleLabel : this.authorLabel
  }

  private syncLabelText(layer: CassetteLayer) {
    const title = clampCassetteLabel(layer.title)
    const author = clampCassetteLabel(layer.author)
    if (this.titleLabel.text.text !== title) this.titleLabel.text.text = title
    if (this.authorLabel.text.text !== author) this.authorLabel.text.text = author
    this.titleLabel.root.visible = title.length > 0
    this.authorLabel.root.visible = author.length > 0
    const color = toColorInputValue(layer.textColor, CASSETTE_LAYER_DEFAULTS.textColor)
    if (this.labelColor !== color) {
      this.labelColor = color
      this.titleLabel.text.style.fill = color
      this.authorLabel.text.style.fill = color
    }
  }

  private syncLabelPositions() {
    this.titleLabel.root.position.set(
      TITLE_BASE.x + this.titleOffsetX,
      TITLE_BASE.y + this.titleOffsetY,
    )
    this.authorLabel.root.position.set(
      AUTHOR_BASE.x + this.authorOffsetX,
      AUTHOR_BASE.y + this.authorOffsetY,
    )
  }

  private syncLabelChrome(handle: LabelHandle) {
    const bounds = handle.text.getLocalBounds()
    const textW = Math.max(0, bounds.width)
    const textH = Math.max(0, bounds.height)
    const hitW = Math.max(LABEL_MIN_HIT_W, textW + LABEL_HIT_PAD_X * 2)
    const hitH = Math.max(LABEL_MIN_HIT_H, textH + LABEL_HIT_PAD_Y * 2)
    // Text anchor is (0, 0.75) — place the box around the glyph box.
    const left = bounds.x - LABEL_HIT_PAD_X
    const top = bounds.y - LABEL_HIT_PAD_Y
    const width = hitW
    const height = hitH

    if (!safeGraphicsClear(handle.hit)) return
    handle.hit
      .rect(left, top, width, height)
      .fill({ color: 0xffffff, alpha: 1 })

    if (!safeGraphicsClear(handle.border)) return
    const focused = this.focusedLabel === handle.kind || this.labelDrag?.which === handle.kind
    const show = this.cassetteSelected && handle.root.visible && !this.labelsLocked
    handle.border.visible = show
    if (show) {
      handle.border
        .roundRect(left, top, width, height, 1.2)
        .stroke({
          width: focused ? 1.1 : 0.7,
          color: LABEL_BOX_COLOR,
          alpha: focused ? 0.95 : 0.7,
        })
    }
  }

  private syncLabelInteractivity() {
    const canDrag = this.labelsInteractive && !this.labelsLocked
    for (const handle of [this.authorLabel, this.titleLabel]) {
      const active = canDrag && handle.root.visible
      handle.hit.eventMode = active ? 'static' : 'none'
      handle.hit.cursor = active ? 'move' : 'default'
      this.syncLabelChrome(handle)
    }
  }

  private syncLabelResolution(drawScale: number) {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
    const needed = Math.min(
      LABEL_MAX_RESOLUTION,
      Math.max(LABEL_MIN_RESOLUTION, Math.ceil(drawScale * dpr)),
    )
    for (const handle of [this.authorLabel, this.titleLabel]) {
      if (handle.text.resolution !== needed) {
        handle.text.resolution = needed
      }
    }
  }

  private emitLabelTransform() {
    this.labelTransformHandler?.({
      titleOffsetX: this.titleOffsetX,
      titleOffsetY: this.titleOffsetY,
      authorOffsetX: this.authorOffsetX,
      authorOffsetY: this.authorOffsetY,
    })
  }

  private resolveDragCanvas(event: FederatedPointerEvent): HTMLCanvasElement | null {
    const native = event.nativeEvent as PointerEvent | undefined
    const fromTarget = native?.target
    if (fromTarget instanceof HTMLCanvasElement) return fromTarget
    if (fromTarget instanceof Element) {
      const nested = fromTarget.closest('canvas')
      if (nested instanceof HTMLCanvasElement) return nested
    }
    return document.querySelector('canvas')
  }

  private clientToLabelLocal(
    clientX: number,
    clientY: number,
    canvas: HTMLCanvasElement | null,
    viewW: number,
    viewH: number,
  ) {
    if (!canvas) return this.container.toLocal({ x: clientX, y: clientY })
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) {
      return this.container.toLocal({ x: clientX, y: clientY })
    }
    const globalX = ((clientX - rect.left) / rect.width) * viewW
    const globalY = ((clientY - rect.top) / rect.height) * viewH
    return this.container.toLocal({ x: globalX, y: globalY })
  }

  private ensureLabelWindowListeners() {
    if (this.labelWindowBound) return
    this.labelWindowBound = true
    window.addEventListener('pointermove', this.onLabelWindowPointerMove)
    window.addEventListener('pointerup', this.onLabelWindowPointerUp)
    window.addEventListener('pointercancel', this.onLabelWindowPointerUp)
  }

  private removeLabelWindowListeners() {
    if (!this.labelWindowBound) return
    this.labelWindowBound = false
    window.removeEventListener('pointermove', this.onLabelWindowPointerMove)
    window.removeEventListener('pointerup', this.onLabelWindowPointerUp)
    window.removeEventListener('pointercancel', this.onLabelWindowPointerUp)
  }

  private endLabelDrag(commit: boolean) {
    if (!this.labelDrag) return
    this.labelDrag = null
    this.removeLabelWindowListeners()
    if (commit) this.emitLabelTransform()
    this.syncLabelInteractivity()
    this.invalidateHandler?.()
  }

  private onLabelPointerDown(which: LabelKind, event: FederatedPointerEvent) {
    if (event.button !== 0) return
    if (!this.labelsInteractive || this.labelsLocked) return

    event.stopPropagation()
    this.focusedLabel = which

    // Selecting the cassette first (same as clicking a layer body).
    if (!this.cassetteSelected) {
      this.pointerDownHandler?.(event)
      this.syncLabelInteractivity()
      return
    }

    // Don't start a competing whole-layer drag while moving sticker text.
    event.preventDefault?.()

    const local = this.container.toLocal(event.global)
    this.labelDrag = {
      which,
      pointerId: event.pointerId,
      startLocalX: local.x,
      startLocalY: local.y,
      startOffsetX: which === 'title' ? this.titleOffsetX : this.authorOffsetX,
      startOffsetY: which === 'title' ? this.titleOffsetY : this.authorOffsetY,
      canvas: this.resolveDragCanvas(event),
      viewW: this.lastViewW,
      viewH: this.lastViewH,
    }
    this.ensureLabelWindowListeners()
    this.syncLabelInteractivity()
    this.invalidateHandler?.()
  }

  private readonly onLabelWindowPointerMove = (event: PointerEvent) => {
    const drag = this.labelDrag
    if (!drag || event.pointerId !== drag.pointerId) return

    const local = this.clientToLabelLocal(
      event.clientX,
      event.clientY,
      drag.canvas,
      drag.viewW,
      drag.viewH,
    )
    const dx = local.x - drag.startLocalX
    const dy = local.y - drag.startLocalY
    if (drag.which === 'title') {
      this.titleOffsetX = clampCassetteParam('titleOffsetX', drag.startOffsetX + dx)
      this.titleOffsetY = clampCassetteParam('titleOffsetY', drag.startOffsetY + dy)
    } else {
      this.authorOffsetX = clampCassetteParam('authorOffsetX', drag.startOffsetX + dx)
      this.authorOffsetY = clampCassetteParam('authorOffsetY', drag.startOffsetY + dy)
    }
    // Keep offsets local during drag — committing every move floods React history.
    this.syncLabelPositions()
    // Avoid rebuilding hit geometry mid-drag (breaks pointer capture/targets).
    this.invalidateHandler?.()
  }

  private readonly onLabelWindowPointerUp = (event: PointerEvent) => {
    const drag = this.labelDrag
    if (!drag || event.pointerId !== drag.pointerId) return
    this.endLabelDrag(true)
  }

  update(
    layer: CassetteLayer,
    size: EngineSize,
    elapsed: number,
    transform: CassetteTransform,
    analysis: AudioReactiveState | null,
    options?: { selected?: boolean },
  ) {
    this.ensureStyle(layer.styleId)

    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)
    this.lastViewW = viewW
    this.lastViewH = viewH
    const halfW = viewW * 0.5
    const halfH = viewH * 0.5

    const scaleAmt = clampCassetteParam('scale', transform.scale)
    const audioAmt = clampCassetteParam('audioReactive', layer.audioReactive)
    const sx = Math.max(0.01, (transform.scaleX ?? 1) * scaleAmt)
    const sy = Math.max(0.01, (transform.scaleY ?? 1) * scaleAmt)

    this.labelsLocked = layer.locked === true
    this.cassetteSelected = options?.selected === true
    if (!this.cassetteSelected) this.focusedLabel = null
    this.syncLabelText(layer)
    if (!this.labelDrag) {
      this.titleOffsetX = clampCassetteParam('titleOffsetX', layer.titleOffsetX)
      this.titleOffsetY = clampCassetteParam('titleOffsetY', layer.titleOffsetY)
      this.authorOffsetX = clampCassetteParam('authorOffsetX', layer.authorOffsetX)
      this.authorOffsetY = clampCassetteParam('authorOffsetY', layer.authorOffsetY)
    }
    this.syncLabelPositions()
    this.syncLabelInteractivity()

    const bass = analysis?.bass ?? 0
    const energy = analysis?.energy ?? analysis?.volume ?? 0
    const transient = analysis?.transient ?? 0
    const pulse = audioAmt * (0.35 + energy * 0.45 + bass * 0.35 + transient * 0.25)
    const bobY = Math.sin(elapsed * 2.2) * pulse * 10
    const tilt = Math.sin(elapsed * 1.6 + 0.4) * pulse * 4.5
    const scalePulse = 1 + pulse * 0.04

    // Hubs spin at a steady rate — not audio-driven.
    const revsPerSec = 0.22
    const hubAngle = ((elapsed * revsPerSec) % 1) * Math.PI * 2
    this.leftWheel.rotation = hubAngle
    this.rightWheel.rotation = hubAngle

    const fit = Math.min(viewW, viewH) * 0.72
    const base = Math.min(fit / ART_W, fit / ART_H)
    const drawScaleX = base * sx * scalePulse
    const drawScaleY = base * sy * scalePulse
    this.syncLabelResolution(Math.max(drawScaleX, drawScaleY))

    const cx = halfW + transform.offsetX * halfW
    const cy = halfH + transform.offsetY * halfH + bobY

    this.container.visible = true
    this.container.zIndex = transform.zIndex
    this.container.position.set(cx, cy)
    this.container.rotation = ((transform.rotation + tilt) * Math.PI) / 180
    this.container.alpha = Math.min(1, transform.opacity)
    this.container.scale.set(drawScaleX, drawScaleY)

    const dispW = ART_W * drawScaleX
    const dispH = ART_H * drawScaleY
    this.selectionBounds = {
      x: cx - dispW * 0.5,
      y: cy - dispH * 0.5,
      width: dispW,
      height: dispH,
    }
    this.syncHitArea(ART_W, ART_H)
  }

  private syncHitArea(width: number, height: number) {
    if (!this.hitArea) {
      this.hitArea = new Graphics()
      this.hitArea.alpha = 0.001
      // Above the sprite (so body is draggable), below label chrome.
      this.hitArea.zIndex = 1
      this.container.addChild(this.hitArea)
      if (this.pointerDownHandler) {
        this.hitArea.on('pointerdown', this.pointerDownHandler)
      }
    }
    if (!safeGraphicsClear(this.hitArea)) return
    this.hitArea
      .rect(-width / 2, -height / 2, Math.max(1, width), Math.max(1, height))
      .fill({ color: 0xffffff, alpha: 1 })
    const interactive = Boolean(this.pointerDownHandler)
    this.hitArea.eventMode = interactive ? 'static' : 'none'
    this.hitArea.cursor = interactive ? 'move' : 'default'
  }

  setPointerDownHandler(handler: ((event: FederatedPointerEvent) => void) | null) {
    if (this.pointerDownHandler && this.hitArea) {
      this.hitArea.off('pointerdown', this.pointerDownHandler)
    }
    this.pointerDownHandler = handler ?? undefined
    this.labelsInteractive = Boolean(handler)
    this.syncLabelInteractivity()
    if (this.hitArea) {
      if (handler) this.hitArea.on('pointerdown', handler)
      this.hitArea.eventMode = handler ? 'static' : 'none'
      this.hitArea.cursor = handler ? 'move' : 'default'
    }
  }

  setLabelTransformHandler(
    handler: ((patch: CassetteLabelTransformPatch) => void) | null,
  ) {
    this.labelTransformHandler = handler ?? undefined
  }

  setInvalidateHandler(handler: (() => void) | null) {
    this.invalidateHandler = handler ?? undefined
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
        || current === this.sprite
        || current === this.leftWheel
        || current === this.rightWheel
        || current === this.hitArea
        || current === this.titleLabel.root
        || current === this.authorLabel.root
        || current === this.titleLabel.hit
        || current === this.authorLabel.hit
        || current === this.titleLabel.text
        || current === this.authorLabel.text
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
    this.setLabelTransformHandler(null)
    this.setInvalidateHandler(null)
    this.endLabelDrag(false)
    for (const handle of [this.titleLabel, this.authorLabel]) {
      handle.hit.off('pointerdown')
    }
    this.loadGeneration += 1
    this.baseSvgText = null
    for (const sprite of [this.sprite, this.leftWheel, this.rightWheel]) {
      destroyTexture(sprite.texture)
      sprite.texture = Texture.EMPTY
    }
    try {
      this.root.removeChild(this.container)
    } catch {
      /* already detached */
    }
    this.container.destroy({ children: true })
  }
}
