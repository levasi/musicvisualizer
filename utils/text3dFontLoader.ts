import { FontLoader, type Font } from 'three/addons/loaders/FontLoader.js'

const loader = new FontLoader()
const fontCache = new Map<string, Promise<Font>>()

/** Loads (and caches) a bundled typeface.json font for 3D text geometry. */
export function loadText3DFont(url: string): Promise<Font> {
  let cached = fontCache.get(url)
  if (!cached) {
    cached = loader.loadAsync(url)
    fontCache.set(url, cached)
  }
  return cached
}
