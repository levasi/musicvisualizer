import { afterEach, describe, expect, it, vi } from 'vitest'
import { isOwnProjectAssetUrl, isUserAssetPathname } from './projectAssetBlobs'

const HASH = 'b'.repeat(64)

afterEach(() => vi.unstubAllEnvs())

describe('isUserAssetPathname', () => {
  it('allows content-hash names in the user’s own folder', () => {
    expect(isUserAssetPathname(`project-assets/u1/${HASH}.png`, 'u1')).toBe(true)
  })

  it('rejects another user’s folder, nested paths and non-hash names', () => {
    expect(isUserAssetPathname(`project-assets/u2/${HASH}.png`, 'u1')).toBe(false)
    expect(isUserAssetPathname(`project-assets/${HASH}.png`, 'u1')).toBe(false)
    expect(isUserAssetPathname(`project-assets/u1/x/${HASH}.png`, 'u1')).toBe(false)
    expect(isUserAssetPathname(`project-assets/u1/${HASH}.opt.webp`, 'u1')).toBe(false)
    expect(isUserAssetPathname('project-assets/u1/photo.png', 'u1')).toBe(false)
  })
})

describe('isOwnProjectAssetUrl', () => {
  it('only accepts project files in this deployment’s store', () => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'vercel_blob_rw_AbC123_secret')
    expect(isOwnProjectAssetUrl(`https://abc123.public.blob.vercel-storage.com/project-assets/u1/${HASH}.png`)).toBe(true)
    expect(isOwnProjectAssetUrl(`https://evil.public.blob.vercel-storage.com/project-assets/u1/${HASH}.png`)).toBe(false)
    expect(isOwnProjectAssetUrl(`https://abc123.public.blob.vercel-storage.com/other/${HASH}.png`)).toBe(false)
    expect(isOwnProjectAssetUrl('https://example.com/project-assets/x.png')).toBe(false)
  })
})
