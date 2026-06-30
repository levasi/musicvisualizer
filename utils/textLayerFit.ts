import type { ViewPlaneSize } from '~/utils/imageLayerFit'
import type { AspectRatio } from '~/types/visualizer'
import { aspectRatioToParts } from '~/utils/aspectRatio'

/** Internal canvas render size — visual size comes from `fontSize` on the plane, not texture pixels. */
export const TEXT_TEXTURE_RENDER_FONT_SIZE = 96

/** Short side of standard export resolution (1080p baseline). */
export const EXPORT_SHORT_SIDE = 1080

const LINE_HEIGHT = 1.3

export interface TextPlaneSizeOptions {
  /** Scale cap height with preview viewport height (Pixi preview). */
  relativeToViewport?: boolean
  referenceViewportHeight?: number
}

/** Reference output height for fontSize so preview scales with the canvas. */
export function referenceViewportHeight(aspect: AspectRatio = '16:9'): number {
  const { w, h } = aspectRatioToParts(aspect)
  if (h >= w) return Math.round((EXPORT_SHORT_SIDE * h) / w)
  return EXPORT_SHORT_SIDE
}

/**
 * Map layer font size to plane size. With `relativeToViewport`, cap height scales
 * proportionally to the preview canvas (matches normalized layer positions).
 */
export function computeTextPlaneSize(
  textureWidth: number,
  textureHeight: number,
  view: ViewPlaneSize,
  viewportHeightPx: number,
  fontSize: number,
  scale: number,
  options?: TextPlaneSizeOptions,
): { width: number; height: number } {
  if (textureWidth <= 0 || textureHeight <= 0 || viewportHeightPx <= 0) {
    return { width: 1, height: 1 }
  }

  const aspect = textureWidth / textureHeight
  const s = Math.max(0.25, scale)

  if (options?.relativeToViewport) {
    const refHeight = options.referenceViewportHeight ?? EXPORT_SHORT_SIDE
    const capHeight =
      fontSize * LINE_HEIGHT * s * (viewportHeightPx / Math.max(1, refHeight))
    return { width: capHeight * aspect, height: capHeight }
  }

  const worldPerPixel = view.height / viewportHeightPx
  const capHeight = fontSize * LINE_HEIGHT * worldPerPixel * s
  return { width: capHeight * aspect, height: capHeight }
}
