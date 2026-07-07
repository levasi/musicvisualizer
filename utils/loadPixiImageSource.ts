import { Assets, Texture } from 'pixi.js'
import { loadUprightImageCanvas } from '~/utils/loadUprightImageCanvas'

export interface PixiImageSource {
  texture: Texture
  width: number
  height: number
  /** Pixi Assets cache key when loaded via Assets.load; null for canvas textures. */
  assetKey: string | null
}

const SVG_MIME = 'image/svg+xml'

function isBlobOrDataUrl(url: string): boolean {
  return url.startsWith('blob:') || url.startsWith('data:')
}

function hasSvgExtension(url: string): boolean {
  const path = url.split('?')[0]?.toLowerCase() ?? ''
  return path.endsWith('.svg')
}

function isSvgDataUrl(url: string): boolean {
  return url.startsWith(`data:${SVG_MIME}`)
}

/**
 * blob: URLs never carry a file extension, so a suffix check can't tell an SVG
 * blob from a raster one. Sniff the real Content-Type (blob: fetches echo the
 * source Blob's type) and return the SVG text when it matches, else null.
 */
async function sniffBlobSvgText(url: string): Promise<string | null> {
  if (!url.startsWith('blob:')) return null
  const res = await fetch(url)
  if (!(res.headers.get('content-type') ?? '').includes(SVG_MIME)) return null
  return res.text()
}

async function loadViaAssets(url: string): Promise<PixiImageSource> {
  if (!Assets.cache.has(url)) {
    await Assets.load<Texture>(url)
  }
  const texture = Assets.get<Texture>(url)
  const width = texture.width || texture.orig?.width || 1
  const height = texture.height || texture.orig?.height || 1
  return { texture, width, height, assetKey: url }
}

/** Load a raster image via canvas (EXIF-correct) or URL via Pixi Assets (SVG-safe). */
export async function loadPixiImageSource(url: string): Promise<PixiImageSource> {
  if (hasSvgExtension(url) || isSvgDataUrl(url)) {
    return loadViaAssets(url)
  }

  if (isBlobOrDataUrl(url)) {
    const svgText = await sniffBlobSvgText(url)
    if (svgText !== null) {
      return loadViaAssets(`data:${SVG_MIME};charset=utf-8,${encodeURIComponent(svgText)}`)
    }
    const { canvas, width, height } = await loadUprightImageCanvas(url)
    const texture = Texture.from(canvas)
    return { texture, width, height, assetKey: null }
  }

  return loadViaAssets(url)
}
