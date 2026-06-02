import type { ViewPlaneSize } from '~/utils/imageLayerFit'

/** Internal canvas render size — visual size comes from `fontSize` on the plane, not texture pixels. */
export const TEXT_TEXTURE_RENDER_FONT_SIZE = 96

const LINE_HEIGHT = 1.3

/**
 * Map layer font size to on-screen cap height (CSS px at scale 1), then width from texture aspect.
 */
export function computeTextPlaneSize(
  textureWidth: number,
  textureHeight: number,
  view: ViewPlaneSize,
  viewportHeightPx: number,
  fontSize: number,
  scale: number,
): { width: number; height: number } {
  if (textureWidth <= 0 || textureHeight <= 0 || viewportHeightPx <= 0) {
    return { width: 1, height: 1 }
  }

  const aspect = textureWidth / textureHeight
  const worldPerPixel = view.height / viewportHeightPx
  const capHeight = fontSize * LINE_HEIGHT * worldPerPixel * Math.max(0.25, scale)
  return { width: capHeight * aspect, height: capHeight }
}
