import { Rectangle } from 'pixi.js'
import type { ColorLayer, ImageLayer, ShapeLayer, TextLikeLayer, VideoLayer } from '~/types/layers'
import { imageLayerFit, videoLayerFit } from '~/types/layers'
import { computeContainPlaneSize, computeCoverPlaneSize } from '~/utils/imageLayerFit'
import { computeTextPlaneSize, referenceViewportHeight } from '~/utils/textLayerFit'
import { hexToPixiTint } from '~/utils/pixiColor'
import type { SelectionBounds } from '~/engine/pixi/PixiTextLayerTransform'
import { pixelView } from '~/engine/pixi/pixiLayerHelpers'
import type { LayerSpriteEntry, PixiCompositorContext } from '~/engine/pixi/compositorTypes'

/** Sizing and placement of sprite-backed layers (image, video, text, timer, color, shape). */

export function applySpriteTransform(
  selectionEnabled: boolean,
  entry: LayerSpriteEntry,
  layer: ImageLayer | VideoLayer | TextLikeLayer | ColorLayer | ShapeLayer,
  ctx: PixiCompositorContext,
  flipH = false,
  flipV = false,
  tint = '#ffffff',
  scaleMul = 1,
  offsetXAdd = 0,
  offsetYAdd = 0,
  rotationAddDeg = 0,
) {
  const { width, height } = ctx.size
  const baseX = (layer.offsetX ?? 0) * width * 0.5
  const baseY = -(layer.offsetY ?? 0) * height * 0.5

  entry.sprite.position.set(
    width / 2 + baseX + offsetXAdd,
    height / 2 + baseY + offsetYAdd,
  )
  entry.sprite.rotation = -(((layer.rotation ?? 0) + rotationAddDeg) * Math.PI) / 180

  const texW = entry.sourceWidth || entry.texture?.width || 1
  const texH = entry.sourceHeight || entry.texture?.height || 1
  const axisScaleX = layer.scaleX ?? 1
  const axisScaleY = layer.scaleY ?? 1
  const sx = (entry.fitWidth / texW) * scaleMul * axisScaleX * (flipH ? -1 : 1)
  const sy = (entry.fitHeight / texH) * scaleMul * axisScaleY * (flipV ? -1 : 1)
  entry.sprite.scale.set(sx, sy)

  if (layer.type === 'image' || layer.type === 'video') {
    entry.sprite.tint = hexToPixiTint(tint)
  } else {
    entry.sprite.tint = 0xffffff
  }

  if (selectionEnabled && entry.texture) {
    const displayW = Math.max(1, entry.fitWidth * Math.abs(scaleMul) * Math.abs(axisScaleX))
    const displayH = Math.max(1, entry.fitHeight * Math.abs(scaleMul) * Math.abs(axisScaleY))
    const absSx = Math.max(1e-6, Math.abs(sx))
    const absSy = Math.max(1e-6, Math.abs(sy))
    entry.sprite.hitArea = new Rectangle(
      -(displayW / absSx) / 2,
      -(displayH / absSy) / 2,
      displayW / absSx,
      displayH / absSy,
    )
  } else {
    entry.sprite.hitArea = null
  }
}

export function getSpriteDisplaySize(entry: LayerSpriteEntry): { width: number; height: number } {
  const texW = Math.max(1, entry.sourceWidth)
  const texH = Math.max(1, entry.sourceHeight)
  const fitW = Math.max(1, entry.fitWidth)
  const fitH = Math.max(1, entry.fitHeight)
  const scaleMulX = (Math.abs(entry.sprite.scale.x) * texW) / fitW
  const scaleMulY = (Math.abs(entry.sprite.scale.y) * texH) / fitH
  return {
    width: fitW * scaleMulX,
    height: fitH * scaleMulY,
  }
}

export function getSpriteSelectionBounds(
  entry: LayerSpriteEntry,
  ctx: PixiCompositorContext,
): SelectionBounds {
  const sprite = entry.sprite
  const { width: displayW, height: displayH } = getSpriteDisplaySize(entry)
  const cx = sprite.x
  const cy = sprite.y
  const rot = sprite.rotation

  let x: number
  let y: number
  let width: number
  let height: number

  if (Math.abs(rot) < 1e-6) {
    x = cx - displayW / 2
    y = cy - displayH / 2
    width = displayW
    height = displayH
  } else {
    const cos = Math.cos(rot)
    const sin = Math.sin(rot)
    const hw = displayW / 2
    const hh = displayH / 2
    const corners = [
      { x: -hw, y: -hh },
      { x: hw, y: -hh },
      { x: hw, y: hh },
      { x: -hw, y: hh },
    ]
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const c of corners) {
      const gx = cx + c.x * cos - c.y * sin
      const gy = cy + c.x * sin + c.y * cos
      minX = Math.min(minX, gx)
      minY = Math.min(minY, gy)
      maxX = Math.max(maxX, gx)
      maxY = Math.max(maxY, gy)
    }
    x = minX
    y = minY
    width = maxX - minX
    height = maxY - minY
  }

  if (entry.kind === 'image' || entry.kind === 'video') {
    const layer = ctx.settings.layers?.find((l) => l.id === entry.layerId)
    const fit =
      layer?.type === 'image'
        ? imageLayerFit(layer)
        : layer?.type === 'video'
          ? videoLayerFit(layer)
          : null
    if (fit === 'cover') {
      const viewW = ctx.size.width
      const viewH = ctx.size.height
      const overflows =
        x < -0.5
        || y < -0.5
        || x + width > viewW + 0.5
        || y + height > viewH + 0.5
      if (overflows) {
        const right = Math.min(viewW, x + width)
        const bottom = Math.min(viewH, y + height)
        x = Math.max(0, x)
        y = Math.max(0, y)
        width = Math.max(0, right - x)
        height = Math.max(0, bottom - y)
      }
    }
  }

  return { x, y, width, height }
}

export function fitImageLayer(selectionEnabled: boolean, entry: LayerSpriteEntry, layer: ImageLayer, ctx: PixiCompositorContext) {
  if (!entry.texture) return

  const view = pixelView(ctx.size)
  const fit = imageLayerFit(layer)

  if (fit === 'cover') {
    const cover = computeCoverPlaneSize(
      entry.sourceWidth,
      entry.sourceHeight,
      view,
      layer.scale ?? 1,
    )
    entry.fitWidth = cover.width
    entry.fitHeight = cover.height
  } else {
    const contain = computeContainPlaneSize(
      entry.sourceWidth,
      entry.sourceHeight,
      view,
      layer.scale ?? 1,
    )
    entry.fitWidth = contain.width
    entry.fitHeight = contain.height
  }

  entry.sprite.alpha = layer.opacity
  applySpriteTransform(selectionEnabled, 
    entry,
    layer,
    ctx,
    layer.flipH,
    layer.flipV,
    layer.tint || '#ffffff',
  )
}

export function fitVideoLayer(selectionEnabled: boolean, entry: LayerSpriteEntry, layer: VideoLayer, ctx: PixiCompositorContext) {
  if (!entry.texture) return

  const view = pixelView(ctx.size)
  const fit = videoLayerFit(layer)

  if (fit === 'cover') {
    const cover = computeCoverPlaneSize(
      entry.sourceWidth,
      entry.sourceHeight,
      view,
      layer.scale ?? 1,
    )
    entry.fitWidth = cover.width
    entry.fitHeight = cover.height
  } else {
    const contain = computeContainPlaneSize(
      entry.sourceWidth,
      entry.sourceHeight,
      view,
      layer.scale ?? 1,
    )
    entry.fitWidth = contain.width
    entry.fitHeight = contain.height
  }

  entry.sprite.alpha = layer.opacity
  applySpriteTransform(selectionEnabled, 
    entry,
    layer,
    ctx,
    layer.flipH,
    layer.flipV,
    layer.tint || '#ffffff',
  )
}

export function fitTextLayer(selectionEnabled: boolean, entry: LayerSpriteEntry, layer: TextLikeLayer, ctx: PixiCompositorContext) {
  if (!entry.texture) return

  const view = pixelView(ctx.size)
  const plane = computeTextPlaneSize(
    entry.sourceWidth,
    entry.sourceHeight,
    view,
    ctx.size.height,
    layer.fontSize,
    layer.scale ?? 1,
    {
      relativeToViewport: true,
      referenceViewportHeight: referenceViewportHeight(ctx.settings.aspectRatio),
    },
  )
  entry.fitWidth = plane.width
  entry.fitHeight = plane.height

  entry.sprite.alpha = layer.opacity
  applySpriteTransform(selectionEnabled, entry, layer, ctx)
}

export function fitColorLayer(selectionEnabled: boolean, entry: LayerSpriteEntry, layer: ColorLayer, ctx: PixiCompositorContext) {
  if (!entry.texture) return

  const view = pixelView(ctx.size)
  const widthFrac = Math.max(0.05, Math.min(1, layer.width ?? 1))
  const heightFrac = Math.max(0.05, Math.min(1, layer.height ?? 1))
  const scale = layer.scale ?? 1

  // Size the fill (not the padded texture) to the target, so the transparent margin
  // falls outside it instead of showing as a border around a full-canvas color.
  const pad = entry.contentPad ?? 0
  const padScaleX = entry.sourceWidth / Math.max(1, entry.sourceWidth - pad * 2)
  const padScaleY = entry.sourceHeight / Math.max(1, entry.sourceHeight - pad * 2)
  entry.fitWidth = view.width * widthFrac * scale * padScaleX
  entry.fitHeight = view.height * heightFrac * scale * padScaleY
  entry.sprite.alpha = layer.opacity
  applySpriteTransform(selectionEnabled, entry, layer, ctx)
}

export function fitShapeLayer(selectionEnabled: boolean, entry: LayerSpriteEntry, layer: ShapeLayer, ctx: PixiCompositorContext) {
  if (!entry.texture) return

  const view = pixelView(ctx.size)
  const widthFrac = Math.max(0.05, Math.min(1, layer.width ?? 0.35))
  const heightFrac = Math.max(0.05, Math.min(1, layer.height ?? 0.35))
  const scale = layer.scale ?? 1
  const shape = layer.shape ?? 'rectangle'

  if (shape === 'circle' || shape === 'star' || shape === 'hexagon') {
    const diameter = Math.min(view.width, view.height) * widthFrac * scale
    entry.fitWidth = diameter
    entry.fitHeight = diameter
  } else if (shape === 'line') {
    entry.fitWidth = view.width * widthFrac * scale
    entry.fitHeight = Math.max(4, layer.strokeWidth || 4) * scale
  } else {
    entry.fitWidth = view.width * widthFrac * scale
    entry.fitHeight = view.height * heightFrac * scale
  }

  entry.sprite.alpha = layer.opacity
  applySpriteTransform(selectionEnabled, entry, layer, ctx)
}
