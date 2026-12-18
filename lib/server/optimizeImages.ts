import { createHash } from 'node:crypto'
import { BlobNotFoundError, head, put } from '@vercel/blob'
import sharp from 'sharp'
import type { MusicVisualizerProject, ProjectAsset } from '@/types/project'
import { PROJECT_ASSET_BLOB_PREFIX } from '@/features/project/projectAssets'
import { isOwnProjectAssetUrl } from '@/lib/server/projectAssetBlobs'

/** Stored originals stay sharp in the editor; previews are resized separately. */
const STORED_MAX_SIZE = 2560
const CONVERTIBLE = /^image\/(jpeg|png)$/

/**
 * Re-encode JPEG/PNG assets as WebP, for every save (projects and templates). WebP and animated
 * assets are skipped, so re-saves don't lose quality.
 *
 * Inline assets are converted in place. Assets the browser already uploaded to Blob are fetched,
 * converted and stored in the original's folder as `<source sha256>.opt.webp`; a later save of
 * the same image finds that file and skips the work.
 */
export async function optimizeProjectImages(
  project: MusicVisualizerProject,
): Promise<MusicVisualizerProject> {
  const entries = await Promise.all(
    Object.entries(project.assets ?? {}).map(async ([id, asset]) => [id, await optimizeAsset(asset)] as const),
  )
  return { ...project, assets: Object.fromEntries(entries) }
}

async function optimizeAsset(asset: ProjectAsset): Promise<ProjectAsset> {
  if (!CONVERTIBLE.test(asset.mime)) return asset
  if (asset.dataBase64 !== undefined) return optimizeInlineAsset(asset, asset.dataBase64)
  if (asset.url) return optimizeBlobAsset(asset, asset.url)
  return asset
}

function webpName(name: string): string {
  return name.replace(/\.[^.]+$/, '') + '.webp'
}

/** The WebP bytes, or null to keep the original (animated, undecodable, or not smaller). */
async function toWebp(original: Buffer): Promise<Buffer | null> {
  try {
    const image = sharp(original)
    // Re-encoding keeps only the first frame of an animated PNG; leave those as they are.
    if (((await image.metadata()).pages ?? 1) > 1) return null
    const webp = await image
      .rotate() // apply EXIF orientation; WebP output drops the tag
      .resize({ width: STORED_MAX_SIZE, height: STORED_MAX_SIZE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
    return webp.length < original.length ? webp : null
  } catch {
    // An image sharp can't decode (but a browser may still show) must not fail the whole save.
    return null
  }
}

async function optimizeInlineAsset(asset: ProjectAsset, dataBase64: string): Promise<ProjectAsset> {
  const webp = await toWebp(Buffer.from(dataBase64, 'base64'))
  if (!webp) return asset
  return { mime: 'image/webp', name: webpName(asset.name), dataBase64: webp.toString('base64') }
}

async function optimizeBlobAsset(asset: ProjectAsset, url: string): Promise<ProjectAsset> {
  const token = process.env.BLOB_READ_WRITE_TOKEN
  // Only ever download files from our own store (the server must not fetch arbitrary URLs).
  if (!token || !isOwnProjectAssetUrl(url)) return asset

  try {
    // Uploaded files are `<folder>/<sha256>.<ext>`; the WebP goes in the same folder. Any other
    // name falls back to hashing the bytes into a shared folder.
    const pathname = new URL(url).pathname.slice(1)
    const match = pathname.match(/^(.*\/)([0-9a-f]{64})\.[a-z0-9]+$/)
    let sourceHash = match?.[2]
    const folder = match?.[1] ?? `${PROJECT_ASSET_BLOB_PREFIX}optimized/`
    const optimizedPath = (hash: string) => `${folder}${hash}.opt.webp`

    if (sourceHash) {
      const existing = await findBlob(optimizedPath(sourceHash), token)
      if (existing) return { mime: 'image/webp', name: webpName(asset.name), url: existing }
    }

    const res = await fetch(url)
    if (!res.ok) return asset
    const original = Buffer.from(await res.arrayBuffer())
    sourceHash ??= createHash('sha256').update(original).digest('hex')

    const webp = await toWebp(original)
    if (!webp) return asset

    const stored = await put(optimizedPath(sourceHash), webp, {
      access: 'public',
      token,
      contentType: 'image/webp',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
    })
    return { mime: 'image/webp', name: webpName(asset.name), url: stored.url }
  } catch (err) {
    // Converting is an optimization: keep the uploaded original rather than failing the save.
    console.error('Could not convert project image to WebP', err)
    return asset
  }
}

async function findBlob(pathname: string, token: string): Promise<string | null> {
  try {
    return (await head(pathname, { token })).url
  } catch (err) {
    if (err instanceof BlobNotFoundError) return null
    throw err
  }
}
