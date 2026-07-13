import type { TextAlign, TextFontStyle, TextTransform } from '~/types/layers'
import { TEXT_TEXTURE_RENDER_FONT_SIZE } from '~/utils/textLayerFit'

const PADDING = 20
const MAX_SIZE = 2048

export interface TextCanvasOptions {
  text: string
  color: string
  fontFamily: string
  fontWeight: string
  fontStyle?: TextFontStyle
  textAlign: TextAlign
  letterSpacing?: number
  lineHeight?: number
  textTransform?: TextTransform
  strokeWidth?: number
  strokeColor?: string
  shadowEnabled?: boolean
  shadowBlur?: number
  shadowColor?: string
  shadowOffsetX?: number
  shadowOffsetY?: number
}

function applyTextTransform(text: string, transform: TextTransform): string {
  switch (transform) {
    case 'uppercase':
      return text.toUpperCase()
    case 'lowercase':
      return text.toLowerCase()
    case 'capitalize':
      return text.replace(/\b\w/g, (char) => char.toUpperCase())
    default:
      return text
  }
}

/** Width of a line including manual letter-spacing (canvas kerning ignores it otherwise). */
function measureLineWidth(ctx: CanvasRenderingContext2D, line: string, letterSpacing: number): number {
  const chars = Array.from(line)
  if (!chars.length) return 0
  if (!letterSpacing) return ctx.measureText(line).width
  const base = chars.reduce((sum, char) => sum + ctx.measureText(char).width, 0)
  return base + letterSpacing * (chars.length - 1)
}

/** Draws one line, applying manual per-character spacing when letterSpacing is set. */
function drawLine(
  ctx: CanvasRenderingContext2D,
  line: string,
  anchorX: number,
  y: number,
  align: TextAlign,
  letterSpacing: number,
  lineWidth: number,
  strokeWidth: number,
): void {
  if (!letterSpacing) {
    if (strokeWidth > 0) ctx.strokeText(line, anchorX, y)
    ctx.fillText(line, anchorX, y)
    return
  }

  const savedAlign = ctx.textAlign
  ctx.textAlign = 'left'

  let x = anchorX
  if (align === 'center') x = anchorX - lineWidth / 2
  else if (align === 'right') x = anchorX - lineWidth

  for (const char of Array.from(line)) {
    if (strokeWidth > 0) ctx.strokeText(char, x, y)
    ctx.fillText(char, x, y)
    x += ctx.measureText(char).width + letterSpacing
  }

  ctx.textAlign = savedAlign
}

export function createTextLayerCanvas(
  options: TextCanvasOptions,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const renderFontSize = TEXT_TEXTURE_RENDER_FONT_SIZE
  const fontStyle: TextFontStyle = options.fontStyle === 'italic' ? 'italic' : 'normal'
  const letterSpacing = options.letterSpacing ?? 0
  const lineHeight = options.lineHeight ?? 1.3
  const strokeWidth = Math.max(0, options.strokeWidth ?? 0)
  const shadowEnabled = options.shadowEnabled ?? false
  const shadowBlur = Math.max(0, options.shadowBlur ?? 0)
  const shadowOffsetX = options.shadowOffsetX ?? 0
  const shadowOffsetY = options.shadowOffsetY ?? 0
  const font = `${fontStyle} ${options.fontWeight} ${renderFontSize}px ${options.fontFamily}`

  const raw = options.text.trim() || ' '
  const lines = applyTextTransform(raw, options.textTransform ?? 'none').split('\n')

  const measure = document.createElement('canvas')
  const measureCtx = measure.getContext('2d')!
  measureCtx.font = font
  const lineWidths = lines.map((line) => measureLineWidth(measureCtx, line, letterSpacing))

  const textWidth = Math.ceil(Math.max(1, ...lineWidths))
  const lineHeightPx = renderFontSize * lineHeight
  const textHeight = Math.ceil(lineHeightPx * lines.length)

  const shadowPad = shadowEnabled
    ? Math.ceil(shadowBlur + Math.max(Math.abs(shadowOffsetX), Math.abs(shadowOffsetY)))
    : 0
  const strokePad = Math.ceil(strokeWidth / 2)
  const pad = PADDING + shadowPad + strokePad

  const canvas = document.createElement('canvas')
  canvas.width = Math.min(MAX_SIZE, Math.max(4, textWidth + pad * 2))
  canvas.height = Math.min(MAX_SIZE, Math.max(4, textHeight + pad * 2))

  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.font = font
  ctx.fillStyle = options.color
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'

  if (strokeWidth > 0) {
    ctx.strokeStyle = options.strokeColor ?? '#000000'
    ctx.lineWidth = strokeWidth
  }

  if (shadowEnabled) {
    ctx.shadowColor = options.shadowColor ?? '#00000066'
    ctx.shadowBlur = shadowBlur
    ctx.shadowOffsetX = shadowOffsetX
    ctx.shadowOffsetY = shadowOffsetY
  }

  let anchorX = pad
  if (options.textAlign === 'center') {
    ctx.textAlign = 'center'
    anchorX = canvas.width / 2
  } else if (options.textAlign === 'right') {
    ctx.textAlign = 'right'
    anchorX = canvas.width - pad
  } else {
    ctx.textAlign = 'left'
  }

  lines.forEach((line, i) => {
    const y = pad + lineHeightPx * i + lineHeightPx / 2
    drawLine(ctx, line, anchorX, y, options.textAlign, letterSpacing, lineWidths[i], strokeWidth)
  })

  return {
    canvas,
    width: canvas.width,
    height: canvas.height,
  }
}
