export interface UprightImageCanvasResult {
  canvas: HTMLCanvasElement
  width: number
  height: number
}

/** Load image upright (EXIF-corrected) as a canvas for Pixi or other 2D renderers. */
export async function loadUprightImageCanvas(url: string): Promise<UprightImageCanvasResult> {
  const blob = await fetch(url).then((r) => r.blob())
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

  return { canvas, width, height }
}
