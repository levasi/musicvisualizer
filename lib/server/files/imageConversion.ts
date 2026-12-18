import sharp from 'sharp'
import { ApiError } from '@/lib/server/api-error'

/** Stored images stay sharp in the editor; cards use the preview. */
export const STORED_MAX_SIZE = 2560
export const PREVIEW_MAX_SIZE = 960

/** Raster formats stored as WebP. SVG stays vector; anything else isn't an image we convert. */
const RASTER = /^image\/(jpeg|png|gif|webp|avif|tiff|bmp)$/

export function isRasterImage(mime: string): boolean {
  return RASTER.test(mime.trim().toLowerCase())
}

export interface ConvertedImage {
  webp: Buffer
  /** A smaller copy for template cards, or null when the image is already that small. */
  preview: Buffer | null
}

/**
 * Store every raster image as WebP, once, when it is uploaded:
 * - resized to at most 2560px, EXIF orientation applied;
 * - animated GIF/WebP stay animated;
 * - PNG and GIF (often flat art) are also tried lossless, and the smaller result is kept;
 * - a WebP already within size is kept byte for byte, so it never loses quality again.
 */
export async function convertImage(original: Buffer, mime: string): Promise<ConvertedImage> {
  let metadata: sharp.Metadata
  try {
    metadata = await sharp(original).metadata()
  } catch {
    throw new ApiError(400, 'This image could not be read. Use a JPEG, PNG, GIF or WebP file.')
  }
  const animated = (metadata.pages ?? 1) > 1
  const width = metadata.width ?? 0
  const height = (animated ? metadata.pageHeight : metadata.height) ?? 0
  const oversized = Math.max(width, height) > STORED_MAX_SIZE
  const type = mime.trim().toLowerCase()

  const pipeline = () =>
    sharp(original, { animated })
      .rotate() // apply EXIF orientation; WebP output drops the tag
      .resize({ width: STORED_MAX_SIZE, height: STORED_MAX_SIZE, fit: 'inside', withoutEnlargement: true })

  let webp: Buffer
  if (type === 'image/webp' && !oversized) {
    webp = original
  } else {
    webp = await pipeline().webp({ quality: 85 }).toBuffer()
    if (type === 'image/png' || type === 'image/gif') {
      const lossless = await pipeline().webp({ lossless: true }).toBuffer()
      if (lossless.length < webp.length) webp = lossless
    }
  }

  const preview =
    Math.max(width, height) > PREVIEW_MAX_SIZE
      ? await sharp(webp) // first frame only: cards are stills
          .resize({ width: PREVIEW_MAX_SIZE, height: PREVIEW_MAX_SIZE, fit: 'inside' })
          .webp({ quality: 80 })
          .toBuffer()
      : null

  return { webp, preview }
}
