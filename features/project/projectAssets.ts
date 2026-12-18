import type { ProjectAsset } from '~/types/project'
import type { ImageLayer, VideoLayer, VisualizerLayer } from '~/types/layers'
import type { VisualizerSettings } from '~/types/visualizer'
import { getImageBlobSource, registerImageBlobSource } from '~/layers/shared/layerImageBlobStore'
import { cloneVisualizerSettings } from '~/features/project/settingsClone'
import { parseFileUrl } from '~/features/project/fileUrls'

export const PROJECT_ASSET_PREFIX = 'asset://'

export type ProjectAssetRef = `asset://${string}`

export function isProjectAssetRef(value: string | null | undefined): value is ProjectAssetRef {
  return typeof value === 'string' && value.startsWith(PROJECT_ASSET_PREFIX)
}

export function projectAssetRef(id: string): string {
  return `${PROJECT_ASSET_PREFIX}${id}`
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      if (typeof result !== 'string') {
        reject(new Error('Failed to read blob'))
        return
      }
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'))
    reader.readAsDataURL(blob)
  })
}

/** Stored files seen while loading, so saving again reuses them instead of re-downloading. */
const remoteAssets = new Map<string, ProjectAsset>()

function rememberRemoteAsset(asset: ProjectAsset & { url: string }): string {
  remoteAssets.set(asset.url, { mime: asset.mime, name: asset.name, url: asset.url })
  return asset.url
}

function remoteAssetFor(url: string): ProjectAsset | null {
  const known = remoteAssets.get(url)
  if (known) return { ...known }
  const parsed = parseFileUrl(url)
  if (!parsed) return null
  // A stored file we didn't load ourselves (e.g. a catalog template's): infer the type from its name.
  const ext = parsed.name.split('.').pop() ?? ''
  const mime =
    Object.entries(MIME_EXTENSIONS).find(([, known]) => known === ext)?.[0] ?? 'application/octet-stream'
  return { mime, name: parsed.name, url }
}

/**
 * Inline copies of local files (blob:, data:, bundled /images/…), by URL. Those URLs never change
 * content, so saving again reuses the same bytes, and the same string instance, which lets
 * uploadProjectAssets recognise files it already stored without hashing them again.
 */
const INLINE_CACHE_LIMIT = 100
const inlineBySrc = new Map<string, ProjectAsset>()

function rememberInline(src: string, asset: ProjectAsset): void {
  inlineBySrc.set(src, asset)
  if (inlineBySrc.size > INLINE_CACHE_LIMIT) inlineBySrc.delete(inlineBySrc.keys().next().value!)
}

export function base64ToBlob(asset: ProjectAsset): Blob {
  if (asset.dataBase64 === undefined) throw new Error(`“${asset.name}” is not stored inline`)
  const binary = atob(asset.dataBase64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: asset.mime || 'application/octet-stream' })
}

export function assetToObjectUrl(asset: ProjectAsset): string {
  return URL.createObjectURL(base64ToBlob(asset))
}

/** A URL for an asset that can sit in JSON: the Blob URL, or a data: URL for inline bytes. */
export function assetToDataUrl(asset: ProjectAsset): string {
  if (asset.url) return asset.url
  const mime = asset.mime?.trim() || 'application/octet-stream'
  return `data:${mime};base64,${asset.dataBase64}`
}

export function mapSettingsUrls(
  settings: VisualizerSettings,
  resolve: (url: string | null) => string | null,
): VisualizerSettings {
  const next = cloneVisualizerSettings(settings)
  next.backgroundImage = resolve(next.backgroundImage)
  next.artworkImage = resolve(next.artworkImage)
  next.layers = (next.layers ?? []).map((layer): VisualizerLayer => {
    if (layer.type === 'image') {
      return { ...layer, imageUrl: resolve(layer.imageUrl) }
    }
    if (layer.type === 'video') {
      return { ...layer, videoUrl: resolve(layer.videoUrl) }
    }
    return layer
  })
  return next
}

function resolveAssetUrl(
  url: string | null,
  assets: Record<string, ProjectAsset>,
  toUrl: (asset: ProjectAsset) => string,
): string | null {
  if (!url || !isProjectAssetRef(url)) return url
  const asset = assets[url.slice(PROJECT_ASSET_PREFIX.length)]
  return asset ? toUrl(asset) : null
}

export async function fetchUrlAsBlob(url: string): Promise<Blob> {
  const cached = getImageBlobSource(url)
  if (cached) return cached

  if (url.startsWith('data:')) {
    return dataUrlToBlob(url)
  }

  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to fetch asset: ${url}`)
  return res.blob()
}

function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) throw new Error('Invalid data URL')
  const header = dataUrl.slice(0, comma)
  const base64 = dataUrl.slice(comma + 1)
  const mime = header.match(/data:([^;,]+)/)?.[1] ?? 'application/octet-stream'
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

async function resolveUrlToBlob(
  url: string,
  defaultName: string,
): Promise<{ blob: Blob; name: string }> {
  const blob = await fetchUrlAsBlob(url)
  let name = defaultName
  if (!url.startsWith('blob:')) {
    const pathName = url.split('/').pop()?.split('?')[0]
    if (pathName) name = pathName
  }
  return { blob, name }
}

async function embedUrl(
  url: string | null,
  assets: Record<string, ProjectAsset>,
  defaultName: string,
): Promise<string | null> {
  if (!url) return null
  const src: string = url
  if (src.startsWith(PROJECT_ASSET_PREFIX)) return src
  const embeddable =
    src.startsWith('blob:')
    || src.startsWith('data:')
    || src.startsWith('http')
    || src.startsWith('https')
    || src.startsWith('/')

  if (!embeddable) return src

  const id = crypto.randomUUID()
  // Already stored: keep pointing at it rather than downloading it to inline again.
  const remote = remoteAssetFor(src)
  if (remote) {
    assets[id] = remote
    return projectAssetRef(id)
  }
  const known = inlineBySrc.get(src)
  if (known) {
    assets[id] = known
    return projectAssetRef(id)
  }
  try {
    const { blob, name } = await resolveUrlToBlob(src, defaultName)
    assets[id] = {
      mime: blob.type || 'application/octet-stream',
      name,
      dataBase64: await blobToBase64(blob),
    }
    if (!src.startsWith('http')) rememberInline(src, assets[id])
    return projectAssetRef(id)
  } catch {
    throw new Error(
      `Could not embed “${defaultName}”. Re-upload the file and save again.`,
    )
  }
}

/** Replace blob/http URLs with asset:// refs and fill assets map. */
export async function serializeSettingsAssets(
  settings: VisualizerSettings,
): Promise<{ settings: VisualizerSettings; assets: Record<string, ProjectAsset> }> {
  const assets: Record<string, ProjectAsset> = {}
  const next = cloneVisualizerSettings(settings)

  next.backgroundImage = await embedUrl(next.backgroundImage, assets, 'background.png')
  next.artworkImage = await embedUrl(next.artworkImage, assets, 'artwork.png')

  next.layers = await Promise.all(
    (next.layers ?? []).map(async (layer) => {
      if (layer.type === 'image') {
        const img = layer as ImageLayer
        return {
          ...img,
          imageUrl: await embedUrl(img.imageUrl, assets, `${layer.name || 'layer'}.png`),
        }
      }
      if (layer.type === 'video') {
        const video = layer as VideoLayer
        return {
          ...video,
          videoUrl: await embedUrl(video.videoUrl, assets, `${layer.name || 'layer'}.mp4`),
        }
      }
      return layer
    }),
  )

  return { settings: next, assets }
}

export function resolveSettingsAssets(
  settings: VisualizerSettings,
  assets: Record<string, ProjectAsset>,
): VisualizerSettings {
  return mapSettingsUrls(settings, (url) =>
    resolveAssetUrl(url, assets, (asset) => {
      if (asset.url) return rememberRemoteAsset({ ...asset, url: asset.url })
      const blobUrl = assetToObjectUrl(asset)
      registerImageBlobSource(blobUrl, base64ToBlob(asset))
      return blobUrl
    }),
  )
}

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/ogg': 'ogv',
}

/**
 * File extension for an asset URL; Pixi picks its loader from the extension, so it must be a
 * real one. Unknown types (e.g. an empty or octet-stream mime) fall back to the file name's.
 */
export function assetExtension(asset: ProjectAsset): string {
  const fromMime = MIME_EXTENSIONS[asset.mime?.trim().toLowerCase() ?? '']
  if (fromMime) return fromMime
  const fromName = asset.name?.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase()
  return fromName ?? 'bin'
}

/** Point asset:// refs at served files instead of inlining base64. */
export function linkSettingsAssets(
  settings: VisualizerSettings,
  assets: Record<string, ProjectAsset>,
  assetUrl: (id: string, asset: ProjectAsset) => string,
): VisualizerSettings {
  return mapSettingsUrls(settings, (url) => {
    if (!url || !isProjectAssetRef(url)) return url
    const id = url.slice(PROJECT_ASSET_PREFIX.length)
    return assets[id] ? assetUrl(id, assets[id]) : null
  })
}

/** JSON-safe hydration for listing previews (no blob: URLs). */
export function inlineSettingsAssets(
  settings: VisualizerSettings,
  assets: Record<string, ProjectAsset>,
): VisualizerSettings {
  return mapSettingsUrls(settings, (url) => resolveAssetUrl(url, assets, assetToDataUrl))
}
