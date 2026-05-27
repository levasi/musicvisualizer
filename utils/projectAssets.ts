import type { ProjectAsset } from '~/types/project'
import type { ImageLayer, VisualizerLayer } from '~/types/layers'
import type { VisualizerSettings } from '~/types/visualizer'
import { getImageBlobSource, registerImageBlobSource } from '~/utils/layerImageBlobStore'
import { cloneVisualizerSettings } from '~/utils/settingsClone'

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

export function base64ToBlob(asset: ProjectAsset): Blob {
  const binary = atob(asset.dataBase64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: asset.mime || 'application/octet-stream' })
}

export function assetToObjectUrl(asset: ProjectAsset): string {
  return URL.createObjectURL(base64ToBlob(asset))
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
  try {
    const { blob, name } = await resolveUrlToBlob(src, defaultName)
    assets[id] = {
      mime: blob.type || 'application/octet-stream',
      name,
      dataBase64: await blobToBase64(blob),
    }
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
      if (layer.type !== 'image') return layer
      const img = layer as ImageLayer
      return {
        ...img,
        imageUrl: await embedUrl(img.imageUrl, assets, `${layer.name || 'layer'}.png`),
      }
    }),
  )

  return { settings: next, assets }
}

export function resolveSettingsAssets(
  settings: VisualizerSettings,
  assets: Record<string, ProjectAsset>,
): VisualizerSettings {
  const resolve = (url: string | null): string | null => {
    if (!url || !isProjectAssetRef(url)) return url
    const id = url.slice(PROJECT_ASSET_PREFIX.length)
    const asset = assets[id]
    if (!asset) return null
    const blobUrl = assetToObjectUrl(asset)
    registerImageBlobSource(blobUrl, base64ToBlob(asset))
    return blobUrl
  }

  const next = cloneVisualizerSettings(settings)
  next.backgroundImage = resolve(next.backgroundImage)
  next.artworkImage = resolve(next.artworkImage)
  next.layers = (next.layers ?? []).map((layer): VisualizerLayer => {
    if (layer.type !== 'image') return layer
    return { ...layer, imageUrl: resolve(layer.imageUrl) }
  })
  return next
}
