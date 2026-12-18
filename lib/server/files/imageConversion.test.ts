import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { convertImage } from './imageConversion'

const solid = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 40, b: 90 } } })

describe('convertImage', () => {
  it('turns JPEG into WebP within 2560px and makes a preview of large images', async () => {
    const jpeg = await solid(4000, 1000).jpeg().toBuffer()
    const { webp, preview } = await convertImage(jpeg, 'image/jpeg')
    const meta = await sharp(webp).metadata()
    expect(meta.format).toBe('webp')
    expect(meta.width).toBe(2560)
    expect((await sharp(preview!).metadata()).width).toBe(960)
  })

  it('keeps a WebP that is already small enough byte for byte, without a preview', async () => {
    const original = await solid(300, 200).webp({ quality: 50 }).toBuffer()
    const { webp, preview } = await convertImage(original, 'image/webp')
    expect(webp).toBe(original)
    expect(preview).toBeNull()
  })

  it('keeps animation', async () => {
    const frame = (background: string) =>
      sharp({ create: { width: 20, height: 20, channels: 3, background } }).png().toBuffer()
    const gif = await sharp([await frame('#f00'), await frame('#00f')], { join: { animated: true } })
      .gif()
      .toBuffer()
    const { webp } = await convertImage(gif, 'image/gif')
    const meta = await sharp(webp).metadata()
    expect(meta.format).toBe('webp')
    expect(meta.pages).toBe(2)
  })

  it('rejects files that are not images', async () => {
    await expect(convertImage(Buffer.from('nope'), 'image/png')).rejects.toMatchObject({ statusCode: 400 })
  })
})
