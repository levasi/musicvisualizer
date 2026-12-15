import type { ColorLayer } from '~/types/layers'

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

function createFillStyle(
  ctx: CanvasRenderingContext2D,
  layer: ColorLayer,
  x: number,
  y: number,
  width: number,
  height: number,
): CanvasGradient | string {
  if (layer.fillType === 'linearGradient') {
    const angleRad = ((layer.gradientAngle ?? 0) * Math.PI) / 180
    const cx = x + width / 2
    const cy = y + height / 2
    const halfDiag = Math.sqrt(width * width + height * height) / 2
    const dx = Math.cos(angleRad) * halfDiag
    const dy = Math.sin(angleRad) * halfDiag
    const gradient = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy)
    gradient.addColorStop(0, layer.gradientStartColor)
    gradient.addColorStop(1, layer.gradientEndColor)
    return gradient
  }

  if (layer.fillType === 'radialGradient') {
    const cx = x + width / 2
    const cy = y + height / 2
    const radius = Math.max(width, height) / 2
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
    gradient.addColorStop(0, layer.gradientStartColor)
    gradient.addColorStop(1, layer.gradientEndColor)
    return gradient
  }

  return layer.solidColor
}

export interface ColorLayerCanvasOptions {
  layer: ColorLayer
  viewportWidth: number
  viewportHeight: number
}

export function colorLayerContentKey(layer: ColorLayer, viewportWidth: number, viewportHeight: number): string {
  return [
    layer.fillType,
    layer.solidColor,
    layer.gradientStartColor,
    layer.gradientEndColor,
    layer.gradientAngle,
    layer.width,
    layer.height,
    layer.borderWidth,
    layer.borderColor,
    layer.borderRadius,
    layer.blur,
    layer.shadowEnabled,
    layer.shadowBlur,
    layer.shadowColor,
    layer.shadowOffsetX,
    layer.shadowOffsetY,
    viewportWidth,
    viewportHeight,
  ].join('|')
}

export function createColorLayerCanvas(
  options: ColorLayerCanvasOptions,
): { canvas: HTMLCanvasElement; width: number; height: number; pad: number } {
  const { layer, viewportWidth, viewportHeight } = options
  const widthFrac = clamp(layer.width ?? 1, 0.05, 1)
  const heightFrac = clamp(layer.height ?? 1, 0.05, 1)

  const rectW = Math.max(4, Math.round(viewportWidth * widthFrac))
  const rectH = Math.max(4, Math.round(viewportHeight * heightFrac))

  const blur = Math.max(0, layer.blur ?? 0)
  const shadowPad = layer.shadowEnabled
    ? Math.ceil(
      Math.max(
        0,
        (layer.shadowBlur ?? 0) + Math.abs(layer.shadowOffsetX ?? 0) + Math.abs(layer.shadowOffsetY ?? 0),
      ),
    )
    : 0
  const pad = Math.ceil(blur * 2 + shadowPad + (layer.borderWidth ?? 0) + 2)

  const canvas = document.createElement('canvas')
  canvas.width = Math.min(MAX_TEXTURE_SIZE, rectW + pad * 2)
  canvas.height = Math.min(MAX_TEXTURE_SIZE, rectH + pad * 2)

  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  const x = pad
  const y = pad
  const drawW = canvas.width - pad * 2
  const drawH = canvas.height - pad * 2
  const radius = Math.max(0, layer.borderRadius ?? 0)

  if (layer.shadowEnabled && (layer.shadowBlur ?? 0) > 0) {
    ctx.save()
    ctx.shadowColor = layer.shadowColor ?? '#00000080'
    ctx.shadowBlur = layer.shadowBlur ?? 0
    ctx.shadowOffsetX = layer.shadowOffsetX ?? 0
    ctx.shadowOffsetY = layer.shadowOffsetY ?? 0
    roundRectPath(ctx, x, y, drawW, drawH, radius)
    ctx.fillStyle = layer.fillType === 'solid' ? layer.solidColor : layer.gradientStartColor
    ctx.fill()
    ctx.restore()
  }

  ctx.save()
  if (blur > 0) {
    ctx.filter = `blur(${blur}px)`
  }

  roundRectPath(ctx, x, y, drawW, drawH, radius)
  ctx.fillStyle = createFillStyle(ctx, layer, x, y, drawW, drawH)
  ctx.fill()

  const borderWidth = Math.max(0, layer.borderWidth ?? 0)
  if (borderWidth > 0) {
    // Inside border: stroke a path inset by half the width so the whole border sits on the
    // fill. A centered stroke put half of it outside the fill, cut off at the canvas edge.
    const inset = Math.min(borderWidth / 2, drawW / 2, drawH / 2)
    ctx.strokeStyle = layer.borderColor ?? '#ffffff'
    ctx.lineWidth = borderWidth
    roundRectPath(
      ctx,
      x + inset,
      y + inset,
      drawW - inset * 2,
      drawH - inset * 2,
      Math.max(0, radius - inset),
    )
    ctx.stroke()
  }
  ctx.restore()

  return {
    canvas,
    width: canvas.width,
    height: canvas.height,
    // Transparent margin (each side) for blur/shadow/border; the fill sits inside it.
    pad,
  }
}
