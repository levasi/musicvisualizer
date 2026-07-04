import { Circle, Container, Graphics, Rectangle, type FederatedPointerEvent } from 'pixi.js'
import type { TextLikeLayer } from '~/types/layers'
import type { EngineSize } from '~/engine/types'
import { safeGraphicsClear } from '~/utils/pixiGraphics'

import { logLayerTransform } from '~/utils/debugLayerPositions'

export interface TextLayerTransformPatch {
  offsetX?: number
  offsetY?: number
  scale?: number
}

type ScaleCorner = 'nw' | 'ne' | 'sw' | 'se'

interface ActiveDrag {
  kind: 'move' | 'scale'
  layerId: string
  pointerId: number
  startGlobalX: number
  startGlobalY: number
  startOffsetX: number
  startOffsetY: number
  startScale: number
  centerX: number
  centerY: number
  startDist: number
  /** Pointer minus layer center at drag start — keeps the grabbed point under the cursor. */
  grabOffsetX: number
  grabOffsetY: number
}

interface PendingSelect {
  layerId: string
  pointerId: number
  startX: number
  startY: number
}

const SELECTION_PAD = 6
const HANDLE_RADIUS = 6
const HANDLE_HIT_PAD = 10
const DRAG_THRESHOLD = 4
const MIN_SCALE = 0.25
const MAX_SCALE = 2
const MIN_OFFSET = -1
const MAX_OFFSET = 1

const HANDLE_CURSORS: Record<ScaleCorner, string> = {
  nw: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  se: 'nwse-resize',
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export interface TextLayerTransformCallbacks {
  onSelect: (layerId: string | null) => void
  onTransform: (layerId: string, patch: TextLayerTransformPatch) => void
}

export interface SelectionBounds {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Selection chrome + pointer drag for text layer position and scale.
 */
export class PixiTextLayerTransform {
  private readonly root: Container
  private readonly border: Graphics
  private readonly handles: Record<ScaleCorner, Graphics>
  private enabled = false
  private callbacks: TextLayerTransformCallbacks | null = null
  private getLayer: ((layerId: string) => TextLikeLayer | null) | null = null
  private getViewport: (() => EngineSize) | null = null
  private getSelectedLayerId: () => string | null = () => null
  private getSelectionCenter: (layerId: string) => { x: number; y: number } | null = () => null
  private canvas: HTMLCanvasElement | null = null
  private activeDrag: ActiveDrag | null = null
  private pendingSelect: PendingSelect | null = null
  private windowBound = false
  private dragPreview: ({ layerId: string } & TextLayerTransformPatch) | null = null
  private borderPointerDownHandler: ((event: FederatedPointerEvent) => void) | null = null
  private disposed = false

  constructor(parent: Container) {
    this.root = new Container()
    this.root.zIndex = 10_000
    this.root.sortableChildren = true
    this.root.eventMode = 'passive'
    parent.addChild(this.root)

    this.border = new Graphics()
    this.border.eventMode = 'static'
    this.border.cursor = 'move'
    this.root.addChild(this.border)

    this.handles = {} as Record<ScaleCorner, Graphics>
    for (const corner of ['nw', 'ne', 'sw', 'se'] as const) {
      const handle = new Graphics()
      handle.eventMode = 'static'
      handle.cursor = HANDLE_CURSORS[corner]
      handle.visible = false
      handle.on('pointerdown', (event) => this.onHandlePointerDown(corner, event))
      this.handles[corner] = handle
      this.root.addChild(handle)
    }
  }

  setCanvas(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas
  }

  configureResolvers(options: {
    getSelectedLayerId: () => string | null
    getSelectionCenter: (layerId: string) => { x: number; y: number } | null
    getLayer: (layerId: string) => TextLikeLayer | null
    getViewport: () => EngineSize
  }) {
    this.getSelectedLayerId = options.getSelectedLayerId
    this.getSelectionCenter = options.getSelectionCenter
    this.getLayer = options.getLayer
    this.getViewport = options.getViewport
  }

  setEnabled(enabled: boolean, callbacks?: TextLayerTransformCallbacks) {
    this.enabled = enabled
    this.callbacks = enabled ? (callbacks ?? null) : null
    if (!enabled) {
      this.cancelInteraction()
      this.clearOverlay()
    }
  }

  isDraggingLayer(layerId: string) {
    return this.activeDrag?.layerId === layerId
  }

  getDragPreview(layerId: string): TextLayerTransformPatch | null {
    if (this.dragPreview?.layerId !== layerId) return null
    const { layerId: _id, ...patch } = this.dragPreview
    return patch
  }

  /** True when the pointer hit the selection box or a scale handle. */
  isInteractiveTarget(node: Container | null): boolean {
    if (!node) return false
    let current: Container | null = node
    while (current) {
      if (current === this.border) return true
      for (const handle of Object.values(this.handles)) {
        if (current === handle) return true
      }
      if (current === this.root) break
      current = current.parent
    }
    return false
  }

  onTextPointerDown(layerId: string, event: FederatedPointerEvent) {
    if (!this.enabled || !this.callbacks || !this.getLayer) return

    event.stopPropagation()
    const layer = this.getLayer(layerId)
    if (!layer) return

    const global = this.eventToRenderer(event)
    const selectedId = this.getSelectedLayerId()

    if (selectedId === layerId) {
      this.beginMoveDrag(layerId, layer, event.pointerId, global.x, global.y)
      this.capturePointer(event.pointerId)
      return
    }

    this.pendingSelect = {
      layerId,
      pointerId: event.pointerId,
      startX: global.x,
      startY: global.y,
    }
    this.capturePointer(event.pointerId)
    this.ensureWindowListeners()
  }

  updateOverlay(bounds: SelectionBounds | null) {
    if (this.disposed) return
    try {
      if (!this.clearOverlayGraphics()) return
      if (!this.enabled || !bounds || bounds.width <= 0 || bounds.height <= 0) return

      const left = bounds.x - SELECTION_PAD
      const top = bounds.y - SELECTION_PAD
      const width = bounds.width + SELECTION_PAD * 2
      const height = bounds.height + SELECTION_PAD * 2

      this.border.roundRect(left, top, width, height, 6)
      this.border.fill({ color: 0x000000, alpha: 0.001 })
      this.border.stroke({ width: 2, color: 0xa78bfa, alpha: 0.95 })

      if (this.borderPointerDownHandler) {
        this.border.off('pointerdown', this.borderPointerDownHandler)
      }
      this.borderPointerDownHandler = (event) => this.onBorderPointerDown(event)
      this.border.on('pointerdown', this.borderPointerDownHandler)

      const corners: Record<ScaleCorner, { x: number; y: number }> = {
        nw: { x: left, y: top },
        ne: { x: left + width, y: top },
        sw: { x: left, y: top + height },
        se: { x: left + width, y: top + height },
      }

      for (const corner of Object.keys(corners) as ScaleCorner[]) {
        const handle = this.handles[corner]
        const pos = corners[corner]
        const hitR = HANDLE_RADIUS + HANDLE_HIT_PAD
        handle.visible = true
        handle.circle(pos.x, pos.y, HANDLE_RADIUS)
        handle.fill({ color: 0xffffff, alpha: 1 })
        handle.stroke({ width: 2, color: 0xa78bfa, alpha: 1 })
        handle.hitArea = new Circle(pos.x, pos.y, hitR)
      }
    } catch {
      /* graphics destroyed during teardown */
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.cancelInteraction()
    try {
      this.root.destroy({ children: true })
    } catch {
      /* teardown race */
    }
  }

  private eventToRenderer(event: FederatedPointerEvent) {
    return { x: event.global.x, y: event.global.y }
  }

  private clientToRenderer(clientX: number, clientY: number) {
    const canvas = this.canvas
    if (!canvas) return { x: clientX, y: clientY }
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return { x: clientX, y: clientY }
    const viewport = this.getViewport?.() ?? { width: rect.width, height: rect.height }
    return {
      x: ((clientX - rect.left) / rect.width) * viewport.width,
      y: ((clientY - rect.top) / rect.height) * viewport.height,
    }
  }

  private layerCenter(layer: TextLikeLayer, viewport: EngineSize) {
    return {
      x: viewport.width / 2 + (layer.offsetX ?? 0) * viewport.width * 0.5,
      y: viewport.height / 2 - (layer.offsetY ?? 0) * viewport.height * 0.5,
    }
  }

  private offsetsFromCenter(centerX: number, centerY: number, viewport: EngineSize) {
    return {
      offsetX: clamp(
        (centerX - viewport.width / 2) / (viewport.width * 0.5),
        MIN_OFFSET,
        MAX_OFFSET,
      ),
      offsetY: clamp(
        -(centerY - viewport.height / 2) / (viewport.height * 0.5),
        MIN_OFFSET,
        MAX_OFFSET,
      ),
    }
  }

  private onBorderPointerDown(event: FederatedPointerEvent) {
    if (!this.enabled || !this.callbacks || !this.getLayer) return

    event.stopPropagation()
    const layerId = this.getSelectedLayerId()
    if (!layerId) return

    const layer = this.getLayer(layerId)
    if (!layer) return

    const global = this.eventToRenderer(event)
    this.beginMoveDrag(layerId, layer, event.pointerId, global.x, global.y)
    this.capturePointer(event.pointerId)
    this.ensureWindowListeners()
  }

  private onHandlePointerDown(corner: ScaleCorner, event: FederatedPointerEvent) {
    if (!this.enabled || !this.callbacks || !this.getLayer) return

    event.stopPropagation()
    const layerId = this.getSelectedLayerId()
    if (!layerId) return

    const layer = this.getLayer(layerId)
    const center = this.getSelectionCenter(layerId)
    if (!layer || !center) return

    const global = this.eventToRenderer(event)
    const startDist = Math.max(Math.hypot(global.x - center.x, global.y - center.y), 12)

    this.activeDrag = {
      kind: 'scale',
      layerId,
      pointerId: event.pointerId,
      startGlobalX: global.x,
      startGlobalY: global.y,
      startOffsetX: layer.offsetX ?? 0,
      startOffsetY: layer.offsetY ?? 0,
      startScale: layer.scale ?? 1,
      centerX: center.x,
      centerY: center.y,
      startDist,
      grabOffsetX: 0,
      grabOffsetY: 0,
    }
    this.handles[corner].cursor = HANDLE_CURSORS[corner]
    this.capturePointer(event.pointerId)
    this.ensureWindowListeners()
  }

  private beginMoveDrag(
    layerId: string,
    layer: TextLikeLayer,
    pointerId: number,
    globalX: number,
    globalY: number,
  ) {
    this.pendingSelect = null
    const viewport = this.getViewport?.() ?? { width: 1, height: 1 }
    const center = this.getSelectionCenter(layerId) ?? this.layerCenter(layer, viewport)
    this.activeDrag = {
      kind: 'move',
      layerId,
      pointerId,
      startGlobalX: globalX,
      startGlobalY: globalY,
      startOffsetX: layer.offsetX ?? 0,
      startOffsetY: layer.offsetY ?? 0,
      startScale: layer.scale ?? 1,
      centerX: center.x,
      centerY: center.y,
      startDist: 1,
      grabOffsetX: globalX - center.x,
      grabOffsetY: globalY - center.y,
    }
    this.ensureWindowListeners()
  }

  private ensureWindowListeners() {
    if (this.windowBound) return
    this.windowBound = true
    window.addEventListener('pointermove', this.onWindowPointerMove)
    window.addEventListener('pointerup', this.onWindowPointerUp)
    window.addEventListener('pointercancel', this.onWindowPointerUp)
  }

  private removeWindowListeners() {
    if (!this.windowBound) return
    this.windowBound = false
    window.removeEventListener('pointermove', this.onWindowPointerMove)
    window.removeEventListener('pointerup', this.onWindowPointerUp)
    window.removeEventListener('pointercancel', this.onWindowPointerUp)
  }

  private onWindowPointerMove = (event: PointerEvent) => {
    if (this.activeDrag) {
      if (event.pointerId !== this.activeDrag.pointerId) return
      const global = this.clientToRenderer(event.clientX, event.clientY)
      this.updateDragAt(global.x, global.y)
      return
    }

    if (!this.pendingSelect || event.pointerId !== this.pendingSelect.pointerId) return
    const global = this.clientToRenderer(event.clientX, event.clientY)
    const dx = global.x - this.pendingSelect.startX
    const dy = global.y - this.pendingSelect.startY
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      const pending = this.pendingSelect
      const layer = this.getLayer?.(pending.layerId)
      if (layer && this.callbacks) {
        this.callbacks.onSelect(pending.layerId)
        this.beginMoveDrag(pending.layerId, layer, pending.pointerId, pending.startX, pending.startY)
        this.updateDragAt(global.x, global.y)
      }
      this.pendingSelect = null
    }
  }

  private commitActiveDrag() {
    if (!this.activeDrag || !this.callbacks) return

    if (this.dragPreview?.layerId === this.activeDrag.layerId) {
      const { layerId, ...patch } = this.dragPreview
      logLayerTransform('transform:commit-preview', { layerId: layerId.slice(0, 8), patch })
      this.callbacks.onTransform(layerId, patch)
      return
    }

    if (this.activeDrag.kind === 'move' && this.getViewport) {
      const viewport = this.getViewport()
      const centerX = this.activeDrag.centerX
      const centerY = this.activeDrag.centerY
      const { offsetX, offsetY } = this.offsetsFromCenter(centerX, centerY, viewport)
      logLayerTransform('transform:commit-fallback', {
        layerId: this.activeDrag.layerId.slice(0, 8),
        offsetX,
        offsetY,
      })
      this.callbacks.onTransform(this.activeDrag.layerId, { offsetX, offsetY })
      return
    }

    if (this.activeDrag.kind === 'scale') {
      logLayerTransform('transform:commit-scale-fallback', {
        layerId: this.activeDrag.layerId.slice(0, 8),
        scale: this.activeDrag.startScale,
      })
    }
  }

  private onWindowPointerUp = (event: PointerEvent) => {
    if (this.activeDrag && event.pointerId === this.activeDrag.pointerId) {
      this.commitActiveDrag()
      this.activeDrag = null
      this.dragPreview = null
      this.releasePointer(event.pointerId)
      this.removeWindowListeners()
      return
    }

    if (!this.pendingSelect || event.pointerId !== this.pendingSelect.pointerId) return
    this.callbacks?.onSelect(this.pendingSelect.layerId)
    this.pendingSelect = null
    this.releasePointer(event.pointerId)
    this.removeWindowListeners()
  }

  private updateDragAt(globalX: number, globalY: number) {
    if (!this.activeDrag || !this.callbacks || !this.getViewport) return
    const viewport = this.getViewport()

    if (this.activeDrag.kind === 'move') {
      const centerX = globalX - this.activeDrag.grabOffsetX
      const centerY = globalY - this.activeDrag.grabOffsetY
      const { offsetX, offsetY } = this.offsetsFromCenter(centerX, centerY, viewport)
      this.callbacks.onTransform(this.activeDrag.layerId, { offsetX, offsetY })
      this.dragPreview = { layerId: this.activeDrag.layerId, offsetX, offsetY }
      return
    }

    const dist = Math.max(
      Math.hypot(globalX - this.activeDrag.centerX, globalY - this.activeDrag.centerY),
      12,
    )
    const scale = clamp(
      this.activeDrag.startScale * (dist / this.activeDrag.startDist),
      MIN_SCALE,
      MAX_SCALE,
    )
    this.callbacks.onTransform(this.activeDrag.layerId, { scale })
    this.dragPreview = { layerId: this.activeDrag.layerId, scale }
  }

  private cancelInteraction() {
    if (this.activeDrag) this.releasePointer(this.activeDrag.pointerId)
    if (this.pendingSelect) this.releasePointer(this.pendingSelect.pointerId)
    this.activeDrag = null
    this.pendingSelect = null
    this.dragPreview = null
    this.removeWindowListeners()
  }

  private capturePointer(pointerId: number) {
    try {
      this.canvas?.setPointerCapture(pointerId)
    } catch {
      /* canvas may not be in DOM yet */
    }
  }

  private releasePointer(pointerId: number) {
    try {
      if (this.canvas?.hasPointerCapture(pointerId)) {
        this.canvas.releasePointerCapture(pointerId)
      }
    } catch {
      /* ignore */
    }
  }

  private clearOverlay() {
    if (this.disposed) return
    if (this.borderPointerDownHandler) {
      this.border.off('pointerdown', this.borderPointerDownHandler)
      this.borderPointerDownHandler = null
    }
    try {
      this.clearOverlayGraphics()
    } catch {
      /* graphics already destroyed */
    }
  }

  private clearOverlayGraphics(): boolean {
    if (this.disposed) return false
    if (!safeGraphicsClear(this.border)) return false
    for (const handle of Object.values(this.handles)) {
      safeGraphicsClear(handle)
      handle.visible = false
      handle.hitArea = null
    }
    return true
  }
}
