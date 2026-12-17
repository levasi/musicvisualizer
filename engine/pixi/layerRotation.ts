import type { LayerType } from '~/layers/shared/base'

/** Distance from a corner, in preview pixels, within which a drag rotates instead of scales. */
export const ROTATE_ZONE_RADIUS = 32
/** Canvas space needed beside a corner for the area outside the box to be usable. */
const MIN_OUTSIDE_SPACE = 24
export const ROTATION_SNAP_DEG = 15

interface Point {
  x: number
  y: number
}

interface Box extends Point {
  width: number
  height: number
}

/** Renderers that negate the angle: a positive value turns these layers counter-clockwise. */
const COUNTER_CLOCKWISE_TYPES: ReadonlySet<LayerType> = new Set<LayerType>([
  'image',
  'video',
  'text',
  'timer',
  'color',
  'shape',
  'shader',
  'object3d',
])

/** Layers whose Rotation slider runs 0–360; every other layer uses -180–180. */
const FULL_TURN_TYPES: ReadonlySet<LayerType> = new Set<LayerType>([
  'image',
  'video',
  'text',
  'timer',
  'color',
  'shape',
  'shader',
  'circularBars',
])

export interface RotatableLayer {
  type?: LayerType
  rotation?: number
  rotationZ?: number
}

export interface RotationStart {
  type: LayerType
  value: number
}

/** Layer rotation at drag start. 3D objects turn on screen around their Z axis. */
export function rotationStartOf(layer: RotatableLayer): RotationStart | null {
  if (!layer.type) return null
  const value = layer.type === 'object3d' ? layer.rotationZ : layer.rotation
  return { type: layer.type, value: value ?? 0 }
}

function directionOf(type: LayerType): 1 | -1 {
  return COUNTER_CLOCKWISE_TYPES.has(type) ? -1 : 1
}

/** Whole degrees within the layer's slider range. */
function normalizeRotation(type: LayerType, degrees: number): number {
  const turn = ((Math.round(degrees) % 360) + 360) % 360
  return !FULL_TURN_TYPES.has(type) && turn > 180 ? turn - 360 : turn
}

/** Patch that turns a layer clockwise on screen by `clockwiseDeg` from its starting rotation. */
export function rotationPatch(
  start: RotationStart,
  clockwiseDeg: number,
): { rotation?: number; rotationZ?: number } {
  const value = normalizeRotation(start.type, start.value + directionOf(start.type) * clockwiseDeg)
  return start.type === 'object3d' ? { rotationZ: value } : { rotation: value }
}

/** Adjust a turn so the layer lands on the nearest multiple of ROTATION_SNAP_DEG. */
export function snapClockwiseTurn(start: RotationStart, clockwiseDeg: number): number {
  const direction = directionOf(start.type)
  const target = start.value + direction * clockwiseDeg
  const snapped = Math.round(target / ROTATION_SNAP_DEG) * ROTATION_SNAP_DEG
  return (snapped - start.value) * direction
}

/** Screen angle from `center` to `point`, in degrees, growing clockwise (y points down). */
export function pointerAngleDeg(center: Point, point: Point): number {
  return (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI
}

/**
 * True when `point` is close enough to a corner of `box` to rotate. Normally only outside the box,
 * so small layers can still be dragged from inside. Where a corner sits at the canvas edge there
 * is no reachable outside, so the inside counts too (e.g. full-canvas layers).
 */
export function isInRotateZone(
  box: Box,
  viewport: { width: number; height: number },
  point: Point,
): boolean {
  const right = box.x + box.width
  const bottom = box.y + box.height
  const inside = point.x > box.x && point.x < right && point.y > box.y && point.y < bottom
  const spaceLeft = box.x
  const spaceRight = viewport.width - right
  const spaceTop = box.y
  const spaceBottom = viewport.height - bottom

  const corners = [
    { x: box.x, y: box.y, space: Math.max(spaceLeft, spaceTop) },
    { x: right, y: box.y, space: Math.max(spaceRight, spaceTop) },
    { x: box.x, y: bottom, space: Math.max(spaceLeft, spaceBottom) },
    { x: right, y: bottom, space: Math.max(spaceRight, spaceBottom) },
  ]
  return corners.some(
    (corner) =>
      Math.hypot(point.x - corner.x, point.y - corner.y) <= ROTATE_ZONE_RADIUS
      && (!inside || corner.space < MIN_OUTSIDE_SPACE),
  )
}
