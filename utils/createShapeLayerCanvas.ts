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
}

export function shapeLayerContentKey(
  layer: ShapeLayer,
  viewportWidth: number,
  viewportHeight: number,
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
    viewportWidth,
    viewportHeight,
  ].join('|')
}

export function createShapeLayerCanvas(
  options: ShapeLayerCanvasOptions,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const { layer, viewportWidth, viewportHeight } = options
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

  // Canvas matches the declared outer size. Stroke is center-aligned on a path
  // inset by half the stroke so it stays inside the texture — no padding that
  // would later get scaled into fitWidth/fitHeight and shrink the shape.
  const canvas = document.createElement('canvas')
  canvas.width = Math.min(MAX_TEXTURE_SIZE, rectW)
  canvas.height = Math.min(MAX_TEXTURE_SIZE, rectH)

  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  const inset =
    shape === 'line'
      ? Math.min(canvas.width / 2, lineStroke / 2)
      : strokeWidth > 0
        ? Math.min(canvas.width / 2, canvas.height / 2, strokeWidth / 2)
        : 0
  const x = inset
  const y = shape === 'line' ? 0 : inset
  const drawW = Math.max(1, canvas.width - inset * 2)
  const drawH = shape === 'line' ? canvas.height : Math.max(1, canvas.height - inset * 2)
  const cornerRadius = Math.max(0, (layer.cornerRadius ?? 0) - inset)

  buildShapePath(
    ctx,
    shape,
    x,
    y,
    drawW,
    drawH,
    cornerRadius,
    layer.starPoints ?? 5,
  )

  if (shape !== 'line') {
    ctx.fillStyle = layer.fillColor || '#8dba13'
    ctx.fill()
  }

  if (strokeWidth > 0 || shape === 'line') {
    ctx.strokeStyle = layer.strokeColor || '#ffffff'
    ctx.lineWidth = shape === 'line' ? lineStroke : strokeWidth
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
