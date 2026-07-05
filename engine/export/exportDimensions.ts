import type { AspectRatio } from '~/types/visualizer'
import { aspectRatioToParts } from '~/utils/aspectRatio'
import { EXPORT_SHORT_SIDE } from '~/utils/textLayerFit'

export const DEFAULT_EXPORT_FPS = 30

export interface ExportDimensions {
  width: number
  height: number
}

/** Output pixel size (1080p short side) for a given aspect ratio. */
export function exportDimensionsForAspect(
  aspectRatio: AspectRatio,
  shortSide = EXPORT_SHORT_SIDE,
): ExportDimensions {
  const { w, h } = aspectRatioToParts(aspectRatio)
  if (h >= w) {
    return {
      width: shortSide,
      height: Math.round((shortSide * h) / w),
    }
  }
  return {
    width: Math.round((shortSide * w) / h),
    height: shortSide,
  }
}

export function durationInFrames(durationSec: number, fps = DEFAULT_EXPORT_FPS): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 1
  return Math.max(1, Math.ceil(durationSec * fps))
}
