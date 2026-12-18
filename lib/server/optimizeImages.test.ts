import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PROJECT_FILE_VERSION, type MusicVisualizerProject, type ProjectAsset } from '@/types/project'

const blob = vi.hoisted(() => ({
  existing: new Map<string, string>(),
  puts: [] as string[],
}))

vi.mock('@vercel/blob', () => {
  class BlobNotFoundError extends Error {}
  return {
    BlobNotFoundError,
    head: async (pathname: string) => {
      const url = blob.existing.get(pathname)
      if (!url) throw new BlobNotFoundError()
      return { url }
    },
    put: async (pathname: string) => {
      blob.puts.push(pathname)
      return { url: `https://store.public.blob.vercel-storage.com/${pathname}` }
    },
  }
})

const { optimizeProjectImages } = await import('./optimizeImages')

const SOURCE_HASH = 'a'.repeat(64)
const STORE = 'https://store.public.blob.vercel-storage.com'
const FOLDER = 'project-assets/user-1/'
const SOURCE_URL = `${STORE}/${FOLDER}${SOURCE_HASH}.png`
const OPTIMIZED_PATH = `${FOLDER}${SOURCE_HASH}.opt.webp`

/** A photo-like PNG (smooth gradients with grain), where WebP is clearly smaller. */
async function noisyPng(): Promise<Buffer> {
  const width = 256
  const height = 256
  const raw = Buffer.alloc(width * height * 3)
  let seed = 1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      seed = (seed * 1103515245 + 12345) % 2147483648
      const grain = (seed % 16) - 8
      const i = (y * width + x) * 3
      raw[i] = Math.max(0, Math.min(255, x + grain))
      raw[i + 1] = Math.max(0, Math.min(255, y + grain))
      raw[i + 2] = Math.max(0, Math.min(255, ((x + y) >> 1) + grain))
    }
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
}

function projectWith(asset: ProjectAsset): MusicVisualizerProject {
  return {
    version: PROJECT_FILE_VERSION,
    name: 'Test',
    savedAt: '2026-12-19T00:00:00.000Z',
    preset: 'default' as MusicVisualizerProject['preset'],
    settings: {} as MusicVisualizerProject['settings'],
    assets: { a1: asset },
    audio: null,
  }
}

beforeEach(() => {
  blob.existing.clear()
  blob.puts = []
  vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'vercel_blob_rw_store_secret')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('optimizeProjectImages', () => {
  it('converts inline PNGs to WebP', async () => {
    const png = await noisyPng()
    const result = await optimizeProjectImages(
      projectWith({ mime: 'image/png', name: 'photo.png', dataBase64: png.toString('base64') }),
    )
    expect(result.assets.a1).toMatchObject({ mime: 'image/webp', name: 'photo.webp' })
    expect(Buffer.from(result.assets.a1.dataBase64!, 'base64').subarray(8, 12).toString()).toBe('WEBP')
  })

  it('converts uploaded PNGs and stores the WebP next to the original', async () => {
    const png = await noisyPng()
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(png))))

    const result = await optimizeProjectImages(
      projectWith({ mime: 'image/png', name: 'photo.png', url: SOURCE_URL }),
    )

    expect(blob.puts).toEqual([OPTIMIZED_PATH])
    expect(result.assets.a1).toEqual({
      mime: 'image/webp',
      name: 'photo.webp',
      url: `${STORE}/${OPTIMIZED_PATH}`,
    })
  })

  it('reuses an earlier conversion without downloading the original again', async () => {
    const optimizedUrl = `${STORE}/${OPTIMIZED_PATH}`
    blob.existing.set(OPTIMIZED_PATH, optimizedUrl)
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    const result = await optimizeProjectImages(
      projectWith({ mime: 'image/png', name: 'photo.png', url: SOURCE_URL }),
    )

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(blob.puts).toEqual([])
    expect(result.assets.a1.url).toBe(optimizedUrl)
  })

  it('keeps the uploaded original when it cannot be downloaded', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })))
    const asset = { mime: 'image/png', name: 'photo.png', url: SOURCE_URL }
    const result = await optimizeProjectImages(projectWith(asset))
    expect(result.assets.a1).toEqual(asset)
  })

  it('never downloads files from another Blob store', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const asset = {
      mime: 'image/png',
      name: 'photo.png',
      url: `https://other.public.blob.vercel-storage.com/${FOLDER}${SOURCE_HASH}.png`,
    }
    const result = await optimizeProjectImages(projectWith(asset))
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(result.assets.a1).toEqual(asset)
  })

  it('leaves WebP, video and other files alone', async () => {
    const asset = { mime: 'video/mp4', name: 'clip.mp4', url: SOURCE_URL.replace('.png', '.mp4') }
    const result = await optimizeProjectImages(projectWith(asset))
    expect(result.assets.a1).toEqual(asset)
  })
})
