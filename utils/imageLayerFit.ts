import * as THREE from 'three'
import type { EngineSize } from '~/engine/types'

export interface ViewPlaneSize {
  width: number
  height: number
}

const ORTHO_HALF_HEIGHT = 1
/** Slight scale-up so subpixel gaps never show the background at the edges. */
const COVER_BLEED = 1.01

/** World-space size of the orthographic view (matches canvas aspect). */
export function getViewPlaneSize(viewport: EngineSize): ViewPlaneSize {
  const aspect = viewport.width / viewport.height
  const height = ORTHO_HALF_HEIGHT * 2
  return { width: height * aspect, height }
}

/** Contain: full image visible, correct aspect, centered on canvas. */
export function computeContainPlaneSize(
  imageWidth: number,
  imageHeight: number,
  view: ViewPlaneSize,
  scale: number,
): { width: number; height: number } {
  const imgAspect = imageWidth / imageHeight
  const viewAspect = view.width / view.height
  const s = Math.max(0.25, scale)

  if (imgAspect > viewAspect) {
    const width = view.width * s
    return { width, height: width / imgAspect }
  }
  const height = view.height * s
  return { width: height * imgAspect, height }
}

/**
 * Cover canvas: plane is larger than the view in both axes; camera crops overflow.
 * No UV tricks — avoids horizontal letterboxing from incorrect texture coords.
 */
export function computeCoverPlaneSize(
  imageWidth: number,
  imageHeight: number,
  view: ViewPlaneSize,
  scale = 1,
): { width: number; height: number } {
  const imgAspect = imageWidth / imageHeight
  const viewAspect = view.width / view.height
  const s = Math.max(0.25, scale)

  if (imgAspect > viewAspect) {
    const height = view.height * COVER_BLEED * s
    return { width: height * imgAspect, height }
  }
  const width = view.width * COVER_BLEED * s
  return { width, height: width / imgAspect }
}

/** Reset texture to default UVs (full image on plane, no stretch). */
export function resetTextureFit(texture: THREE.Texture) {
  texture.offset.set(0, 0)
  texture.repeat.set(1, 1)
  texture.center.set(0.5, 0.5)
  texture.rotation = 0
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.needsUpdate = true
}
