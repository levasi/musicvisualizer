import * as THREE from 'three'

export interface UprightImageResult {
  texture: THREE.Texture
  width: number
  height: number
}

/**
 * Load image upright (EXIF-corrected) for Three.js.
 * ImageBitmap skips UNPACK_FLIP_Y, so we draw to a canvas and use flipY=true.
 */
export async function loadUprightImageTexture(url: string): Promise<UprightImageResult> {
  const blob = await fetch(url).then(r => r.blob())
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })

  const width = bitmap.width
  const height = bitmap.height

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close?.()
    throw new Error('Could not get 2d context for image upload')
  }
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close?.()

  const texture = new THREE.Texture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.flipY = true
  texture.needsUpdate = true

  return { texture, width, height }
}

export function getImageDimensions(
  source: THREE.Texture['image'],
  fallback?: { width: number; height: number },
): { width: number; height: number } {
  if (fallback) return fallback
  if (!source) return { width: 1, height: 1 }
  if (source instanceof HTMLCanvasElement) {
    return { width: source.width, height: source.height }
  }
  if (source instanceof ImageBitmap) {
    return { width: source.width, height: source.height }
  }
  const img = source as { width?: number; height?: number; videoWidth?: number; videoHeight?: number }
  return {
    width: img.width ?? img.videoWidth ?? 1,
    height: img.height ?? img.videoHeight ?? 1,
  }
}
