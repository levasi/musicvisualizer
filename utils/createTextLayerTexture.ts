import * as THREE from 'three'
import type { TextAlign } from '~/types/layers'
import { TEXT_TEXTURE_RENDER_FONT_SIZE } from '~/utils/textLayerFit'

const PADDING = 20
const MAX_SIZE = 2048

export interface TextTextureOptions {
  text: string
  color: string
  fontFamily: string
  fontWeight: string
  textAlign: TextAlign
}

export function createTextLayerTexture(
  options: TextTextureOptions,
): { texture: THREE.CanvasTexture; width: number; height: number } {
  const displayText = options.text.trim() || ' '
  const renderFontSize = TEXT_TEXTURE_RENDER_FONT_SIZE
  const font = `${options.fontWeight} ${renderFontSize}px ${options.fontFamily}`

  const measure = document.createElement('canvas')
  const measureCtx = measure.getContext('2d')!
  measureCtx.font = font
  const metrics = measureCtx.measureText(displayText)
  const textWidth = Math.ceil(metrics.width)
  const textHeight = Math.ceil(renderFontSize * 1.3)

  const canvas = document.createElement('canvas')
  canvas.width = Math.min(MAX_SIZE, Math.max(4, textWidth + PADDING * 2))
  canvas.height = Math.min(MAX_SIZE, Math.max(4, textHeight + PADDING * 2))

  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.font = font
  ctx.fillStyle = options.color
  ctx.textBaseline = 'middle'

  let x = PADDING
  if (options.textAlign === 'center') {
    ctx.textAlign = 'center'
    x = canvas.width / 2
  } else if (options.textAlign === 'right') {
    ctx.textAlign = 'right'
    x = canvas.width - PADDING
  } else {
    ctx.textAlign = 'left'
  }

  ctx.fillText(displayText, x, canvas.height / 2)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.premultiplyAlpha = false
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true

  return {
    texture,
    width: canvas.width,
    height: canvas.height,
  }
}
