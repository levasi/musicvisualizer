import type { ShapeKind, ShapeLayer } from '~/types/layers'

const MAX_TEXTURE_SIZE = 2048

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function polygonPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radiusX: number,
  radiusY: number,
  sides: number,
  rotation = -Math.PI / 2,
) {
  ctx.beginPath()
  for (let i = 0; i < sides; i += 1) {
    const angle = rotation + (i / sides) * Math.PI * 2
    const x = cx + Math.cos(angle) * radiusX
    const y = cy + Math.sin(angle) * radiusY
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function starPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radiusX: number,
  radiusY: number,
  points: number,
) {
  const spikes = Math.max(3, Math.min(12, Math.round(points)))
  // Keep geometric proportions — never stretch a star into the bounding box.
  const outer = Math.min(radiusX, radiusY)
  const inner = outer * 0.42
  ctx.beginPath()
  for (let i = 0; i < spikes * 2; i += 1) {
    const isOuter = i % 2 === 0
    const angle = -Math.PI / 2 + (i / (spikes * 2)) * Math.PI * 2
    const r = isOuter ? outer : inner
    const x = cx + Math.cos(angle) * r
    const y = cy + Math.sin(angle) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function buildShapePath(
  ctx: CanvasRenderingContext2D,
  shape: ShapeKind,
  x: number,
  y: number,
  width: number,
  height: number,
  cornerRadius: number,
  starPoints: number,
) {
  const cx = x + width / 2
  const cy = y + height / 2

  switch (shape) {
    case 'rectangle':
      roundRectPath(ctx, x, y, width, height, Math.max(0, cornerRadius))
      break
    case 'circle': {
      const r = Math.min(width, height) / 2
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.closePath()
      break
    }
    case 'ellipse':
      ctx.beginPath()
      ctx.ellipse(cx, cy, width / 2, height / 2, 0, 0, Math.PI * 2)
      ctx.closePath()
      break
    case 'triangle':
      ctx.beginPath()
      ctx.moveTo(cx, y)
      ctx.lineTo(x + width, y + height)
      ctx.lineTo(x, y + height)
      ctx.closePath()
      break
    case 'star':
      starPath(ctx, cx, cy, width / 2, height / 2, starPoints)
      break
    case 'hexagon': {
      const r = Math.min(width, height) / 2
      polygonPath(ctx, cx, cy, r, r, 6)
      break
    }
    case 'line':
      ctx.beginPath()
      ctx.moveTo(x, cy)
      ctx.lineTo(x + width, cy)
      break
    default:
      roundRectPath(ctx, x, y, width, height, 0)
  }
}

export interface ShapeLayerCanvasOptions {
  layer: ShapeLayer
  viewportWidth: number
  viewportHeight: number
  /** Texture pixels per layout pixel (see shapeRasterScale). */
  rasterScale?: number
}

/**
 * How much larger than its layout size to draw a shape so it stays sharp: layer scale
 * times screen pixel density, rounded up to a power of two so scaling (dragging handles,
 * animated scale) only redraws when it crosses a step.
 */
export function shapeRasterScale(layer: ShapeLayer, resolution: number): number {
  // Axis stretch (scaleX/scaleY) is drawn into the canvas size itself, so only uniform scale counts.
  const wanted = Math.abs(layer.scale ?? 1) * resolution
  return 2 ** Math.ceil(Math.log2(Math.max(1, wanted)))
}

export function shapeLayerContentKey(
  layer: ShapeLayer,
  viewportWidth: number,
  viewportHeight: number,
  rasterScale = 1,
): string {
  return [
    layer.shape,
    layer.fillColor,
    layer.strokeColor,
    layer.strokeWidth,
    layer.width,
    layer.height,
    layer.cornerRadius,
    layer.starPoints,
    layer.scaleX,
    layer.scaleY,
    viewportWidth,
    viewportHeight,
    rasterScale,
  ].join('|')
}

export function createShapeLayerCanvas(
  options: ShapeLayerCanvasOptions,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const { layer, viewportWidth, viewportHeight, rasterScale = 1 } = options
  const widthFrac = clamp(layer.width ?? 0.35, 0.05, 1)
  const heightFrac = clamp(layer.height ?? 0.35, 0.05, 1)
  const strokeWidth = Math.max(0, layer.strokeWidth ?? 0)
  const shape = layer.shape ?? 'rectangle'
  const lineStroke = Math.max(1, strokeWidth || 4)

  let rectW: number
  let rectH: number

  if (shape === 'circle' || shape === 'star' || shape === 'hexagon') {
    const diameter = Math.max(4, Math.round(Math.min(viewportWidth, viewportHeight) * widthFrac))
    rectW = diameter
    rectH = diameter
  } else if (shape === 'line') {
    rectW = Math.max(4, Math.round(viewportWidth * widthFrac))
    rectH = Math.max(4, Math.round(lineStroke))
  } else {
    rectW = Math.max(4, Math.round(viewportWidth * widthFrac))
    rectH = Math.max(4, Math.round(viewportHeight * heightFrac))
  }

  // Side handles stretch the shape via scaleX/scaleY. Draw that stretch into the canvas
  // (geometry only) and stroke without it, so stroke thickness stays even on every side;
  // the sprite then scales the texture uniformly.
  const axisX = Math.max(1e-3, Math.abs(layer.scaleX ?? 1))
  const axisY = Math.max(1e-3, Math.abs(layer.scaleY ?? 1))
  const outW = rectW * axisX
  const outH = rectH * axisY
  // A line's thickness is its height, so it still follows the vertical handle.
  const lineWidth = shape === 'line' ? lineStroke * axisY : strokeWidth

  // Drawn at rasterScale (capped by the max texture size), in layout units via ctx.scale.
  const pixelScale = Math.min(rasterScale, MAX_TEXTURE_SIZE / outW, MAX_TEXTURE_SIZE / outH)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(outW * pixelScale))
  canvas.height = Math.max(1, Math.round(outH * pixelScale))

  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.scale(canvas.width / outW, canvas.height / outH)

  // Stroke is center-aligned on a path inset by half its width (in output units) so it
  // stays inside the texture; the inset is converted back into unstretched units.
  const inset = shape === 'line'
    ? Math.min(outW / 2, lineWidth / 2)
    : lineWidth > 0
      ? Math.min(outW / 2, outH / 2, lineWidth / 2)
      : 0
  const insetX = inset / axisX
  const insetY = shape === 'line' ? 0 : inset / axisY
  const drawW = Math.max(1e-3, rectW - insetX * 2)
  const drawH = shape === 'line' ? rectH : Math.max(1e-3, rectH - insetY * 2)
  const cornerRadius = Math.max(0, (layer.cornerRadius ?? 0) - inset)

  ctx.save()
  ctx.scale(axisX, axisY)
  buildShapePath(
    ctx,
    shape,
    insetX,
    insetY,
    drawW,
    drawH,
    cornerRadius,
    layer.starPoints ?? 5,
  )
  ctx.restore()

  if (shape !== 'line') {
    ctx.fillStyle = layer.fillColor || '#8dba13'
    ctx.fill()
  }

  if (strokeWidth > 0 || shape === 'line') {
    ctx.strokeStyle = layer.strokeColor || '#ffffff'
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke()
  }

  return {
    canvas,
    width: canvas.width,
    height: canvas.height,
  }
}
