import sharp from 'sharp'
import type { MusicVisualizerProject, ProjectAsset } from '@/types/project'

/** Stored originals stay sharp in the editor; previews are resized separately. */
const STORED_MAX_SIZE = 2560
const CONVERTIBLE = /^image\/(jpeg|png)$/

/** Re-encode JPEG/PNG assets as WebP. WebP and animated assets are skipped, so re-saves don't lose quality. */
export async function optimizeProjectImages(
  project: MusicVisualizerProject,
): Promise<MusicVisualizerProject> {
  const entries = await Promise.all(
    Object.entries(project.assets ?? {}).map(async ([id, asset]) => [id, await toWebp(asset)] as const),
  )
  return { ...project, assets: Object.fromEntries(entries) }
}

async function toWebp(asset: ProjectAsset): Promise<ProjectAsset> {
  if (!CONVERTIBLE.test(asset.mime)) return asset
  const original = Buffer.from(asset.dataBase64, 'base64')
  try {
    const image = sharp(original)
    // Re-encoding keeps only the first frame of an animated PNG; leave those as they are.
    if (((await image.metadata()).pages ?? 1) > 1) return asset
    const webp = await image
      .rotate() // apply EXIF orientation; WebP output drops the tag
      .resize({ width: STORED_MAX_SIZE, height: STORED_MAX_SIZE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
    if (webp.length >= original.length) return asset
    return {
      mime: 'image/webp',
      name: asset.name.replace(/\.[^.]+$/, '') + '.webp',
      dataBase64: webp.toString('base64'),
    }
  } catch {
    // An image sharp can't decode (but a browser may still show) must not fail the whole save.
    return asset
  }
}
