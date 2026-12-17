import { Circle, Container, Graphics, Rectangle, type FederatedPointerEvent } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import { snapLayerCenter, type LayerSnapResult } from '~/layers/shared/layerSnap'
import { safeGraphicsClear } from '~/utils/pixiGraphics'
import {
  isInRotateZone,
  pointerAngleDeg,
  rotationPatch,
  rotationStartOf,
  snapClockwiseTurn,
  type RotatableLayer,
  type RotationStart,
} from '~/engine/pixi/layerRotation'

export interface LayerTransformPatch {
  offsetX?: number
  offsetY?: number
  scale?: number
  /** Non-uniform horizontal scale (1 = none). Set by east/west handles. */
  scaleX?: number
  /** Non-uniform vertical scale (1 = none). Set by north/south handles. */
  scaleY?: number
  rotation?: number
  /** On-screen rotation of 3D objects. */
  rotationZ?: number
  /** Cassette sticker label offsets in art-local units. */
  titleOffsetX?: number
  titleOffsetY?: number
  authorOffsetX?: number
  authorOffsetY?: number
}

/** @deprecated Use LayerTransformPatch */
export type TextLayerTransformPatch = LayerTransformPatch

export interface SelectableLayerTransform extends RotatableLayer {
  offsetX?: number
  offsetY?: number
  scale?: number
  scaleX?: number
  scaleY?: number
  locked?: boolean
}

type ScaleHandle = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 'e' | 's' | 'w'

interface ActiveDrag {
  kind: 'move' | 'scale' | 'rotate'
  layerId: string
  /** All layers transformed together for move/scale. */
  groupLayerIds: string[]
  /** Starting offsets for each group member. */
  groupStartOffsets: Record<string, { offsetX: number; offsetY: number }>
  /** Starting uniform scales for each group member (corner drags). */
  groupStartScales: Record<string, number>
  /** Starting axis scales for each group member (edge drags). */
  groupStartScaleX: Record<string, number>
  groupStartScaleY: Record<string, number>
  pointerId: number
  startGlobalX: number
  startGlobalY: number
  startOffsetX: number
  startOffsetY: number
  startScale: number
  centerX: number
  centerY: number
  startDist: number
  /** Corner = radial; edge = axis-aligned. */
  scaleMode: 'radial' | 'x' | 'y'
  /** Which scale handle started the drag (null for move). */
  scaleHandle: ScaleHandle | null
  /** Pointer minus layer center at drag start — keeps the grabbed point under the cursor. */
  grabOffsetX: number
  grabOffsetY: number
  halfWidth: number
  halfHeight: number
  /** Set for rotate drags: pointer angle and layer rotations at drag start. */
  rotate?: { startAngle: number; starts: Record<string, RotationStart> }
}

interface PendingSelect {
  layerId: string
  pointerId: number
  startX: number
  startY: number
}

const SELECTION_PAD = 0
const HANDLE_RADIUS = 6
const HANDLE_HIT_PAD = 10
const DRAG_THRESHOLD = 4
/** Floor for handle scaling: no upper limit, but a layer must stay big enough to grab again. */
const MIN_SCALE = 0.05
const MIN_OFFSET = -1
const MAX_OFFSET = 1
/** Theme primary green — matches `--primary` in dark mode. */
const SNAP_GUIDE_COLOR = 0x8dba13
const SNAP_GUIDE_ALPHA = 0.85

const HANDLE_CURSORS: Record<ScaleHandle, string> = {
  nw: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  se: 'nwse-resize',
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
}

/** CSS has no rotate cursor: a circular arrow with a white outline, readable on any artwork. */
const ROTATE_CURSOR = (() => {
  const arrow = '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5"/>'
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="-2 -2 28 28" fill="none" stroke-linecap="round" stroke-linejoin="round">'
    + `<g stroke="white" stroke-width="5">${arrow}</g><g stroke="black" stroke-width="2">${arrow}</g></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12, grab`
})()

const ALL_SCALE_HANDLES: ScaleHandle[] = ['nw', 'ne', 'sw', 'se', 'n', 'e', 's', 'w']

function scaleModeForHandle(handle: ScaleHandle): ActiveDrag['scaleMode'] {
  if (handle === 'e' || handle === 'w') return 'x'
  if (handle === 'n' || handle === 's') return 'y'
  return 'radial'
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function isLayerLocked(layer: SelectableLayerTransform | null | undefined) {
  return layer?.locked === true
}

export function unionSelectionBounds(boundsList: SelectionBounds[]): SelectionBounds | null {
  if (boundsList.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const bounds of boundsList) {
    if (bounds.width <= 0 || bounds.height <= 0) continue
    minX = Math.min(minX, bounds.x)
    minY = Math.min(minY, bounds.y)
    maxX = Math.max(maxX, bounds.x + bounds.width)
    maxY = Math.max(maxY, bounds.y + bounds.height)
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || maxX <= minX || maxY <= minY) {
    return null
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

export interface LayerSelectOptions {
  /** Shift-click: add/remove from the current selection instead of replacing it. */
  additive?: boolean
}

export interface LayerTransformCallbacks {
  onSelect: (layerId: string | null, options?: LayerSelectOptions) => void
  onTransform: (layerId: string, patch: LayerTransformPatch) => void
}

export interface SelectionBounds {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Selection chrome + pointer drag for layer position, scale and rotation.
 */
export class PixiTextLayerTransform {
  private readonly root: Container
  private readonly snapGuides: Graphics
  private readonly border: Graphics
  private readonly handles: Record<ScaleHandle, Graphics>
  /** Invisible area around the box corners, below the scale handles. */
  private readonly rotateZone: Container
  private enabled = false
  private callbacks: LayerTransformCallbacks | null = null
  private getLayer: ((layerId: string) => SelectableLayerTransform | null) | null = null
  private getViewport: (() => EngineSize) | null = null
  private getSelectedLayerId: () => string | null = () => null
  private getSelectedLayerIds: () => string[] = () => []
  private getSelectionCenter: (layerId: string) => { x: number; y: number } | null = () => null
  private getSelectionBounds: (layerId: string) => SelectionBounds | null = () => null
  private snapEnabled = false
  private canvas: HTMLCanvasElement | null = null
  private activeDrag: ActiveDrag | null = null
  private pendingSelect: PendingSelect | null = null
  private windowBound = false
  private dragPreviewByLayer = new Map<string, LayerTransformPatch>()
  private borderPointerDownHandler: ((event: FederatedPointerEvent) => void) | null = null
  private disposed = false
  private onPreviewChange: (() => void) | null = null
  private secondaryBorders: Graphics

  constructor(parent: Container, onPreviewChange?: () => void) {
    this.onPreviewChange = onPreviewChange ?? null
    this.root = new Container()
    this.root.zIndex = 10_000
    this.root.sortableChildren = true
    this.root.eventMode = 'passive'
    parent.addChild(this.root)

    this.snapGuides = new Graphics()
    this.snapGuides.eventMode = 'none'
    this.snapGuides.zIndex = 0
    this.root.addChild(this.snapGuides)

    this.secondaryBorders = new Graphics()
    this.secondaryBorders.eventMode = 'none'
    this.secondaryBorders.zIndex = 1
    this.root.addChild(this.secondaryBorders)

    this.border = new Graphics()
    this.border.zIndex = 2
    // Visual-only — a hittable fill would block selecting smaller layers stacked on top.
    this.border.eventMode = 'none'
    this.border.cursor = 'default'
    this.root.addChild(this.border)

    this.rotateZone = new Container()
    this.rotateZone.zIndex = -1
    this.rotateZone.eventMode = 'static'
    this.rotateZone.cursor = ROTATE_CURSOR
    this.rotateZone.visible = false
    this.rotateZone.on('pointerdown', (event) => this.onRotateZonePointerDown(event))
    this.root.addChild(this.rotateZone)

    this.handles = {} as Record<ScaleHandle, Graphics>
    for (const handleId of ALL_SCALE_HANDLES) {
      const handle = new Graphics()
      handle.eventMode = 'static'
      handle.cursor = HANDLE_CURSORS[handleId]
      handle.visible = false
      handle.on('pointerdown', (event) => this.onHandlePointerDown(handleId, event))
      this.handles[handleId] = handle
      this.root.addChild(handle)
    }
  }

  setCanvas(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas
  }

  configureResolvers(options: {
    getSelectedLayerId: () => string | null
    getSelectedLayerIds?: () => string[]
    getSelectionCenter: (layerId: string) => { x: number; y: number } | null
    getSelectionBounds: (layerId: string) => SelectionBounds | null
    getLayer: (layerId: string) => SelectableLayerTransform | null
    getViewport: () => EngineSize
  }) {
    this.getSelectedLayerId = options.getSelectedLayerId
    this.getSelectedLayerIds = options.getSelectedLayerIds
      ?? (() => {
        const id = options.getSelectedLayerId()
        return id ? [id] : []
      })
    this.getSelectionCenter = options.getSelectionCenter
    this.getSelectionBounds = options.getSelectionBounds
    this.getLayer = options.getLayer
    this.getViewport = options.getViewport
  }

  setSnapEnabled(enabled: boolean) {
    this.snapEnabled = enabled
  }

  setEnabled(enabled: boolean, callbacks?: LayerTransformCallbacks) {
    this.enabled = enabled
    this.callbacks = enabled ? (callbacks ?? null) : null
    if (!enabled) {
      this.cancelInteraction()
      this.clearOverlay()
    }
  }

  isDragging() {
    return this.activeDrag !== null
  }

  isDraggingLayer(layerId: string) {
    return this.activeDrag?.layerId === layerId
  }

  getDragPreview(layerId: string): LayerTransformPatch | null {
    return this.dragPreviewByLayer.get(layerId) ?? null
  }

  /** True when the pointer hit the selection box, a scale handle or the rotate area. */
  isInteractiveTarget(node: Container | null): boolean {
    if (!node) return false
    let current: Container | null = node
    while (current) {
      if (current === this.border || current === this.rotateZone) return true
      for (const handle of Object.values(this.handles)) {
        if (current === handle) return true
      }
      if (current === this.root) break
      current = current.parent
    }
    return false
  }

  onLayerPointerDown(layerId: string, event: FederatedPointerEvent) {
    if (!this.enabled || !this.callbacks || !this.getLayer) return
    // Middle / right button: leave for canvas pan and context menus.
    if (event.button !== 0) return

    event.stopPropagation()
    const layer = this.getLayer(layerId)
    if (!layer) return
    if (isLayerLocked(layer)) return

    const global = this.eventToRenderer(event)
    const selectedIds = this.getSelectedLayerIds()
    const additive = event.shiftKey === true

    if (additive) {
      this.pendingSelect = null
      this.callbacks.onSelect(layerId, { additive: true })
      return
    }

    if (selectedIds.includes(layerId)) {
      this.beginMoveDrag(layerId, layer, event.pointerId, global.x, global.y, selectedIds)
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

  updateOverlay(bounds: SelectionBounds | null, _others: SelectionBounds[] = []) {
    if (this.disposed) return
    try {
      if (!this.clearOverlayGraphics()) return
      if (!this.enabled || !bounds || bounds.width <= 0 || bounds.height <= 0) return

      const left = bounds.x - SELECTION_PAD
      const top = bounds.y - SELECTION_PAD
      const width = bounds.width + SELECTION_PAD * 2
      const height = bounds.height + SELECTION_PAD * 2

      this.border.roundRect(left, top, width, height, 6)
      this.border.stroke({ width: 2, color: 0xa78bfa, alpha: 0.95 })

      const selectedIds = this.getSelectedLayerIds()
      const locked = selectedIds.some((id) => isLayerLocked(this.getLayer?.(id)))

      if (this.borderPointerDownHandler) {
        this.border.off('pointerdown', this.borderPointerDownHandler)
        this.borderPointerDownHandler = null
      }
      this.border.eventMode = 'none'
      this.border.cursor = 'default'

      const corners: Record<ScaleHandle, { x: number; y: number }> = {
        nw: { x: left, y: top },
        ne: { x: left + width, y: top },
        sw: { x: left, y: top + height },
        se: { x: left + width, y: top + height },
        n: { x: left + width / 2, y: top },
        e: { x: left + width, y: top + height / 2 },
        s: { x: left + width / 2, y: top + height },
        w: { x: left, y: top + height / 2 },
      }

      if (!locked) {
        const rotating = this.activeDrag?.kind === 'rotate'
        const box = { x: left, y: top, width, height }
        const viewport = this.getViewport?.() ?? { width: 0, height: 0 }
        this.rotateZone.visible = true
        this.rotateZone.hitArea = {
          // While rotating, cover everything so the cursor stays put as the box changes shape.
          contains: (x, y) => rotating || isInRotateZone(box, viewport, { x, y }),
        }
        // The handles would slide around under the pointer; they come back on release.
        if (rotating) return
      }

      for (const handleId of ALL_SCALE_HANDLES) {
        const handle = this.handles[handleId]
        const pos = corners[handleId]
        if (locked) {
          handle.visible = false
          handle.eventMode = 'none'
          continue
        }
        const hitR = HANDLE_RADIUS + HANDLE_HIT_PAD
        handle.visible = true
        handle.eventMode = 'static'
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

  /** @deprecated Use onLayerPointerDown */
  onTextPointerDown(layerId: string, event: FederatedPointerEvent) {
    this.onLayerPointerDown(layerId, event)
  }

  private layerCenter(layer: SelectableLayerTransform, viewport: EngineSize) {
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

  private collectGroupStarts(ids: string[]): {
    groupLayerIds: string[]
    groupStartOffsets: Record<string, { offsetX: number; offsetY: number }>
    groupStartScales: Record<string, number>
    groupStartScaleX: Record<string, number>
    groupStartScaleY: Record<string, number>
  } {
    const groupStartOffsets: Record<string, { offsetX: number; offsetY: number }> = {}
    const groupStartScales: Record<string, number> = {}
    const groupStartScaleX: Record<string, number> = {}
    const groupStartScaleY: Record<string, number> = {}
    for (const id of ids) {
      const member = this.getLayer?.(id)
      if (!member || isLayerLocked(member)) continue
      groupStartOffsets[id] = {
        offsetX: member.offsetX ?? 0,
        offsetY: member.offsetY ?? 0,
      }
      groupStartScales[id] = member.scale ?? 1
      groupStartScaleX[id] = member.scaleX ?? 1
      groupStartScaleY[id] = member.scaleY ?? 1
    }
    return {
      groupLayerIds: Object.keys(groupStartOffsets),
      groupStartOffsets,
      groupStartScales,
      groupStartScaleX,
      groupStartScaleY,
    }
  }

  private getUnionBoundsForIds(ids: string[]): SelectionBounds | null {
    const list: SelectionBounds[] = []
    for (const id of ids) {
      const bounds = this.getSelectionBounds(id)
      if (bounds && bounds.width > 0 && bounds.height > 0) list.push(bounds)
    }
    return unionSelectionBounds(list)
  }

  private onBorderPointerDown(event: FederatedPointerEvent) {
    if (!this.enabled || !this.callbacks || !this.getLayer) return
    if (event.button !== 0) return

    event.stopPropagation()
    const layerId = this.getSelectedLayerId()
    if (!layerId) return

    const layer = this.getLayer(layerId)
    if (!layer) return
    if (isLayerLocked(layer)) return

    const global = this.eventToRenderer(event)
    this.beginMoveDrag(layerId, layer, event.pointerId, global.x, global.y, this.getSelectedLayerIds())
    this.capturePointer(event.pointerId)
    this.ensureWindowListeners()
  }

  private onHandlePointerDown(handleId: ScaleHandle, event: FederatedPointerEvent) {
    if (!this.enabled || !this.callbacks || !this.getLayer) return
    if (event.button !== 0) return

    event.stopPropagation()
    const selectedIds = this.getSelectedLayerIds()
    const layerId = this.getSelectedLayerId() ?? selectedIds[selectedIds.length - 1]
    if (!layerId) return

    const layer = this.getLayer(layerId)
    if (!layer) return
    if (selectedIds.some((id) => isLayerLocked(this.getLayer?.(id)))) return

    const group = this.collectGroupStarts(selectedIds.length ? selectedIds : [layerId])
    if (group.groupLayerIds.length === 0) return

    const union = this.getUnionBoundsForIds(group.groupLayerIds)
    const center = union
      ? { x: union.x + union.width / 2, y: union.y + union.height / 2 }
      : this.getSelectionCenter(layerId)
    if (!center) return

    const global = this.eventToRenderer(event)
    const scaleMode = scaleModeForHandle(handleId)
    const halfWidth = Math.max(union ? union.width / 2 : 0, 12)
    const halfHeight = Math.max(union ? union.height / 2 : 0, 12)
    // Edge handles measure from the opposite edge by default (full span).
    // Shift uses distance from center (half span) — see updateDragAt.
    const startDist =
      scaleMode === 'x'
        ? halfWidth * 2
        : scaleMode === 'y'
          ? halfHeight * 2
          : Math.max(Math.hypot(global.x - center.x, global.y - center.y), 12)

    this.activeDrag = {
      kind: 'scale',
      layerId,
      groupLayerIds: group.groupLayerIds,
      groupStartOffsets: group.groupStartOffsets,
      groupStartScales: group.groupStartScales,
      groupStartScaleX: group.groupStartScaleX,
      groupStartScaleY: group.groupStartScaleY,
      pointerId: event.pointerId,
      startGlobalX: global.x,
      startGlobalY: global.y,
      startOffsetX: layer.offsetX ?? 0,
      startOffsetY: layer.offsetY ?? 0,
      startScale: layer.scale ?? 1,
      centerX: center.x,
      centerY: center.y,
      startDist,
      scaleMode,
      scaleHandle: handleId,
      grabOffsetX: 0,
      grabOffsetY: 0,
      halfWidth,
      halfHeight,
    }
    this.handles[handleId].cursor = HANDLE_CURSORS[handleId]
    this.capturePointer(event.pointerId)
    this.ensureWindowListeners()
  }

  private onRotateZonePointerDown(event: FederatedPointerEvent) {
    if (!this.enabled || !this.callbacks || !this.getLayer || !this.getViewport) return
    if (event.button !== 0) return

    event.stopPropagation()
    const selectedIds = this.getSelectedLayerIds()
    const layerId = this.getSelectedLayerId() ?? selectedIds[selectedIds.length - 1]
    if (!layerId) return

    const layer = this.getLayer(layerId)
    if (!layer) return
    if (selectedIds.some((id) => isLayerLocked(this.getLayer?.(id)))) return

    const group = this.collectGroupStarts(selectedIds.length ? selectedIds : [layerId])
    const starts: Record<string, RotationStart> = {}
    for (const id of group.groupLayerIds) {
      const member = this.getLayer(id)
      const start = member && rotationStartOf(member)
      if (start) starts[id] = start
    }
    if (Object.keys(starts).length === 0) return

    // One layer turns around its own center (its box can be clipped to the canvas);
    // several turn together around the middle of the selection.
    const union =
      group.groupLayerIds.length > 1 ? this.getUnionBoundsForIds(group.groupLayerIds) : null
    const center = union
      ? { x: union.x + union.width / 2, y: union.y + union.height / 2 }
      : this.layerCenter(layer, this.getViewport())
    const global = this.eventToRenderer(event)

    this.pendingSelect = null
    this.activeDrag = {
      kind: 'rotate',
      layerId,
      ...group,
      pointerId: event.pointerId,
      startGlobalX: global.x,
      startGlobalY: global.y,
      startOffsetX: layer.offsetX ?? 0,
      startOffsetY: layer.offsetY ?? 0,
      startScale: layer.scale ?? 1,
      centerX: center.x,
      centerY: center.y,
      startDist: 1,
      scaleMode: 'radial',
      scaleHandle: null,
      grabOffsetX: 0,
      grabOffsetY: 0,
      halfWidth: union ? union.width / 2 : 0,
      halfHeight: union ? union.height / 2 : 0,
      rotate: { startAngle: pointerAngleDeg(center, global), starts },
    }
    this.capturePointer(event.pointerId)
    this.ensureWindowListeners()
    this.onPreviewChange?.()
  }

  private updateRotateDrag(drag: ActiveDrag, globalX: number, globalY: number, snap: boolean) {
    if (!drag.rotate || !this.getViewport) return
    const viewport = this.getViewport()
    const { startAngle, starts } = drag.rotate
    const center = { x: drag.centerX, y: drag.centerY }
    let turn = pointerAngleDeg(center, { x: globalX, y: globalY }) - startAngle
    const primary = starts[drag.layerId]
    if (snap && primary) turn = snapClockwiseTurn(primary, turn)

    const cos = Math.cos((turn * Math.PI) / 180)
    const sin = Math.sin((turn * Math.PI) / 180)
    const isGroup = drag.groupLayerIds.length > 1

    this.dragPreviewByLayer.clear()
    for (const id of drag.groupLayerIds) {
      const start = starts[id]
      const startOffset = drag.groupStartOffsets[id]
      if (!start || !startOffset) continue
      const patch: LayerTransformPatch = rotationPatch(start, turn)
      if (isGroup) {
        const from = this.layerCenter(startOffset, viewport)
        const dx = from.x - center.x
        const dy = from.y - center.y
        Object.assign(
          patch,
          this.offsetsFromCenter(
            center.x + dx * cos - dy * sin,
            center.y + dx * sin + dy * cos,
            viewport,
          ),
        )
      }
      this.dragPreviewByLayer.set(id, patch)
    }
    this.onPreviewChange?.()
  }

  private beginMoveDrag(
    layerId: string,
    layer: SelectableLayerTransform,
    pointerId: number,
    globalX: number,
    globalY: number,
    groupLayerIds: string[],
  ) {
    this.pendingSelect = null
    const viewport = this.getViewport?.() ?? { width: 1, height: 1 }
    const ids = groupLayerIds.includes(layerId) ? groupLayerIds : [layerId]
    const group = this.collectGroupStarts(ids)
    if (!group.groupStartOffsets[layerId]) {
      group.groupStartOffsets[layerId] = {
        offsetX: layer.offsetX ?? 0,
        offsetY: layer.offsetY ?? 0,
      }
      group.groupStartScales[layerId] = layer.scale ?? 1
      group.groupStartScaleX[layerId] = layer.scaleX ?? 1
      group.groupStartScaleY[layerId] = layer.scaleY ?? 1
      group.groupLayerIds = Object.keys(group.groupStartOffsets)
    }

    const union = this.getUnionBoundsForIds(group.groupLayerIds)
    const center = union
      ? { x: union.x + union.width / 2, y: union.y + union.height / 2 }
      : this.getSelectionCenter(layerId) ?? this.layerCenter(layer, viewport)
    const pivot = this.offsetsFromCenter(center.x, center.y, viewport)

    this.activeDrag = {
      kind: 'move',
      layerId,
      groupLayerIds: group.groupLayerIds,
      groupStartOffsets: group.groupStartOffsets,
      groupStartScales: group.groupStartScales,
      groupStartScaleX: group.groupStartScaleX,
      groupStartScaleY: group.groupStartScaleY,
      pointerId,
      startGlobalX: globalX,
      startGlobalY: globalY,
      startOffsetX: pivot.offsetX,
      startOffsetY: pivot.offsetY,
      startScale: layer.scale ?? 1,
      centerX: center.x,
      centerY: center.y,
      startDist: 1,
      scaleMode: 'radial',
      scaleHandle: null,
      grabOffsetX: globalX - center.x,
      grabOffsetY: globalY - center.y,
      halfWidth: union ? union.width / 2 : 0,
      halfHeight: union ? union.height / 2 : 0,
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
      this.updateDragAt(global.x, global.y, event.ctrlKey || event.metaKey, event.shiftKey)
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
        if (!isLayerLocked(layer)) {
          this.beginMoveDrag(
            pending.layerId,
            layer,
            pending.pointerId,
            pending.startX,
            pending.startY,
            [pending.layerId],
          )
          this.updateDragAt(global.x, global.y, event.ctrlKey || event.metaKey)
        }
      }
      this.pendingSelect = null
    }
  }

  private commitActiveDrag() {
    if (!this.activeDrag || !this.callbacks) return

    if (this.dragPreviewByLayer.size > 0) {
      for (const [layerId, patch] of this.dragPreviewByLayer) {
        this.callbacks.onTransform(layerId, patch)
      }
      return
    }

    if (this.activeDrag.kind === 'move' && this.getViewport) {
      const viewport = this.getViewport()
      const centerX = this.activeDrag.centerX
      const centerY = this.activeDrag.centerY
      const { offsetX, offsetY } = this.offsetsFromCenter(centerX, centerY, viewport)
      this.callbacks.onTransform(this.activeDrag.layerId, { offsetX, offsetY })
    }
  }

  private onWindowPointerUp = (event: PointerEvent) => {
    if (this.activeDrag && event.pointerId === this.activeDrag.pointerId) {
      this.commitActiveDrag()
      this.activeDrag = null
      this.dragPreviewByLayer.clear()
      this.clearSnapGuides()
      this.releasePointer(event.pointerId)
      this.removeWindowListeners()
      this.onPreviewChange?.()
      return
    }

    if (!this.pendingSelect || event.pointerId !== this.pendingSelect.pointerId) return
    this.callbacks?.onSelect(this.pendingSelect.layerId)
    this.pendingSelect = null
    this.releasePointer(event.pointerId)
    this.removeWindowListeners()
  }

  private updateDragAt(globalX: number, globalY: number, anchorOppositeEdge = false, snapAngle = false) {
    if (!this.activeDrag || !this.getViewport) return
    if (this.activeDrag.kind === 'rotate') {
      this.updateRotateDrag(this.activeDrag, globalX, globalY, snapAngle)
      return
    }
    const viewport = this.getViewport()

    // Preview-only during drag — do not call onTransform here. Pushing React
    // settings on every pointermove re-renders the editor, which can re-enter
    // this handler and hit "Maximum update depth exceeded". Visuals read
    // dragPreview each frame; commitActiveDrag persists on pointer up.
    if (this.activeDrag.kind === 'move') {
      let centerX = globalX - this.activeDrag.grabOffsetX
      let centerY = globalY - this.activeDrag.grabOffsetY
      if (this.snapEnabled) {
        const snapped = snapLayerCenter(centerX, centerY, viewport, {
          halfWidth: this.activeDrag.halfWidth,
          halfHeight: this.activeDrag.halfHeight,
        })
        centerX = snapped.x
        centerY = snapped.y
        this.updateSnapGuides(snapped, viewport)
      } else {
        this.clearSnapGuides()
      }
      const { offsetX, offsetY } = this.offsetsFromCenter(centerX, centerY, viewport)
      const deltaX = offsetX - this.activeDrag.startOffsetX
      const deltaY = offsetY - this.activeDrag.startOffsetY
      this.dragPreviewByLayer.clear()
      for (const id of this.activeDrag.groupLayerIds) {
        const start = this.activeDrag.groupStartOffsets[id]
        if (!start) continue
        this.dragPreviewByLayer.set(id, {
          offsetX: clamp(start.offsetX + deltaX, MIN_OFFSET, MAX_OFFSET),
          offsetY: clamp(start.offsetY + deltaY, MIN_OFFSET, MAX_OFFSET),
        })
      }
      this.onPreviewChange?.()
      return
    }

    const mode = this.activeDrag.scaleMode
    const handle = this.activeDrag.scaleHandle
    const { centerX, centerY, halfWidth, halfHeight } = this.activeDrag
    // Side handles: default = symmetric from center; Ctrl/Cmd = opposite edge stays fixed.
    const fromCenter = mode === 'radial' || !anchorOppositeEdge

    let factor: number
    if (mode === 'x') {
      if (fromCenter) {
        factor = Math.max(Math.abs(globalX - centerX), 1) / Math.max(halfWidth, 1)
      } else {
        const fixedX = handle === 'w' ? centerX + halfWidth : centerX - halfWidth
        const span = handle === 'w' ? fixedX - globalX : globalX - fixedX
        factor = Math.max(span, 1) / Math.max(halfWidth * 2, 1)
      }
    } else if (mode === 'y') {
      if (fromCenter) {
        factor = Math.max(Math.abs(globalY - centerY), 1) / Math.max(halfHeight, 1)
      } else {
        const fixedY = handle === 'n' ? centerY + halfHeight : centerY - halfHeight
        const span = handle === 'n' ? fixedY - globalY : globalY - fixedY
        factor = Math.max(span, 1) / Math.max(halfHeight * 2, 1)
      }
    } else {
      factor =
        Math.max(Math.hypot(globalX - centerX, globalY - centerY), 12) /
        Math.max(this.activeDrag.startDist, 12)
    }

    this.clearSnapGuides()

    const fixedX =
      mode === 'x' && !fromCenter
        ? (handle === 'w' ? centerX + halfWidth : centerX - halfWidth)
        : centerX
    const fixedY =
      mode === 'y' && !fromCenter
        ? (handle === 'n' ? centerY + halfHeight : centerY - halfHeight)
        : centerY

    this.dragPreviewByLayer.clear()
    for (const id of this.activeDrag.groupLayerIds) {
      const start = this.activeDrag.groupStartOffsets[id]
      if (!start) continue

      const startCx = viewport.width / 2 + start.offsetX * viewport.width * 0.5
      const startCy = viewport.height / 2 - start.offsetY * viewport.height * 0.5

      let nextCx = startCx
      let nextCy = startCy
      if (mode === 'x') {
        nextCx = fromCenter
          ? centerX + (startCx - centerX) * factor
          : fixedX + (startCx - fixedX) * factor
      } else if (mode === 'y') {
        nextCy = fromCenter
          ? centerY + (startCy - centerY) * factor
          : fixedY + (startCy - fixedY) * factor
      } else {
        nextCx = centerX + (startCx - centerX) * factor
        nextCy = centerY + (startCy - centerY) * factor
      }

      const { offsetX, offsetY } = this.offsetsFromCenter(nextCx, nextCy, viewport)

      if (mode === 'x') {
        const startScaleX = this.activeDrag.groupStartScaleX[id] ?? 1
        this.dragPreviewByLayer.set(id, {
          offsetX,
          offsetY,
          scaleX: Math.max(MIN_SCALE, startScaleX * factor),
        })
      } else if (mode === 'y') {
        const startScaleY = this.activeDrag.groupStartScaleY[id] ?? 1
        this.dragPreviewByLayer.set(id, {
          offsetX,
          offsetY,
          scaleY: Math.max(MIN_SCALE, startScaleY * factor),
        })
      } else {
        const startScale = this.activeDrag.groupStartScales[id] ?? 1
        this.dragPreviewByLayer.set(id, {
          offsetX,
          offsetY,
          scale: Math.max(MIN_SCALE, startScale * factor),
        })
      }
    }
    this.onPreviewChange?.()
  }

  private cancelInteraction() {
    if (this.activeDrag) this.releasePointer(this.activeDrag.pointerId)
    if (this.pendingSelect) this.releasePointer(this.pendingSelect.pointerId)
    const hadPreview = this.dragPreviewByLayer.size > 0 || this.activeDrag != null
    this.activeDrag = null
    this.pendingSelect = null
    this.dragPreviewByLayer.clear()
    this.clearSnapGuides()
    this.removeWindowListeners()
    if (hadPreview) this.onPreviewChange?.()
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

  private clearSnapGuides() {
    if (this.disposed) return
    try {
      safeGraphicsClear(this.snapGuides)
    } catch {
      /* graphics already destroyed */
    }
  }

  private updateSnapGuides(result: LayerSnapResult, viewport: EngineSize) {
    if (this.disposed) return
    try {
      if (!safeGraphicsClear(this.snapGuides)) return

      const showVertical = result.snapX === 'center'
      const showHorizontal = result.snapY === 'center'
      if (!showVertical && !showHorizontal) return

      const { width: vw, height: vh } = viewport

      if (showVertical) {
        const x = vw / 2
        this.snapGuides.moveTo(x, 0)
        this.snapGuides.lineTo(x, vh)
      }
      if (showHorizontal) {
        const y = vh / 2
        this.snapGuides.moveTo(0, y)
        this.snapGuides.lineTo(vw, y)
      }

      this.snapGuides.stroke({
        width: 1,
        color: SNAP_GUIDE_COLOR,
        alpha: SNAP_GUIDE_ALPHA,
      })
    } catch {
      /* graphics destroyed during teardown */
    }
  }

  private clearOverlay() {
    if (this.disposed) return
    if (this.borderPointerDownHandler) {
      this.border.off('pointerdown', this.borderPointerDownHandler)
      this.borderPointerDownHandler = null
    }
    try {
      this.clearSnapGuides()
      this.clearOverlayGraphics()
    } catch {
      /* graphics already destroyed */
    }
  }

  private clearOverlayGraphics(): boolean {
    if (this.disposed) return false
    if (!safeGraphicsClear(this.border)) return false
    safeGraphicsClear(this.secondaryBorders)
    this.rotateZone.visible = false
    this.rotateZone.hitArea = null
    for (const handle of Object.values(this.handles)) {
      safeGraphicsClear(handle)
      handle.visible = false
      handle.hitArea = null
    }
    return true
  }
}
