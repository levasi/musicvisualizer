import * as THREE from 'three'
import type { TextAlign } from '~/types/layers'
import { createTextLayerCanvas } from '~/utils/createTextLayerCanvas'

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
  const { canvas, width, height } = createTextLayerCanvas(options)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.premultiplyAlpha = false
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true

  return {
    texture,
    width,
    height,
  }
}
