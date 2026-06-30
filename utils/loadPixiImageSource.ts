import { Assets, Texture } from 'pixi.js'
import { loadUprightImageCanvas } from '~/utils/loadUprightImageCanvas'

export interface PixiImageSource {
  texture: Texture
  width: number
  height: number
  /** Pixi Assets cache key when loaded via Assets.load; null for canvas textures. */
  assetKey: string | null
}

function isBlobOrDataUrl(url: string): boolean {
  return url.startsWith('blob:') || url.startsWith('data:')
}

function isSvgUrl(url: string): boolean {
  const path = url.split('?')[0]?.toLowerCase() ?? ''
  return path.endsWith('.svg')
}

/** Load a raster image via canvas (EXIF-correct) or URL via Pixi Assets (SVG-safe). */
export async function loadPixiImageSource(url: string): Promise<PixiImageSource> {
  if (isBlobOrDataUrl(url) && !isSvgUrl(url)) {
    const { canvas, width, height } = await loadUprightImageCanvas(url)
    const texture = Texture.from(canvas)
    return { texture, width, height, assetKey: null }
  }

  if (!Assets.cache.has(url)) {
    await Assets.load<Texture>(url)
  }
  const texture = Assets.get<Texture>(url)
  const width = texture.width || texture.orig?.width || 1
  const height = texture.height || texture.orig?.height || 1
  return { texture, width, height, assetKey: url }
}
