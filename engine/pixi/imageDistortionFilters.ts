import type { FilterSystem, RenderSurface, Texture } from 'pixi.js'
import { ZoomBlurFilter } from 'pixi-filters/zoom-blur'

/**
 * Distortion filters for image layers, centred on the layer and sized to it.
 *
 * A filter's centre is measured in its input frame (the sprite's on-screen bounds), which
 * changes as the layer moves, scales or rotates. These subclasses re-centre and re-scale
 * themselves from that frame every time they run, so the effect follows the image.
 */

/** Zoom blur radiating from the image centre. `amount` 0–1. */
export class CenteredZoomBlurFilter extends ZoomBlurFilter {
  amount = 0

  constructor() {
    super({ strength: 0, center: { x: 0, y: 0 }, innerRadius: 0, radius: -1 })
  }

  override apply(
    filterManager: FilterSystem,
    input: Texture,
    output: RenderSurface,
    clearMode: boolean,
  ): void {
    const { width, height } = input.frame
    this.center = { x: width / 2, y: height / 2 }
    // Keep a small sharp core so the subject stays readable at full strength.
    this.innerRadius = Math.min(width, height) * 0.08
    this.strength = this.amount * 0.3
    super.apply(filterManager, input, output, clearMode)
  }
}
