import { PROJECT_ASSET_BLOB_PREFIX, isProjectAssetBlobUrl } from '@/features/project/projectAssets'

/** `<sha256>.<ext>`: the only file names clients may upload. */
const CONTENT_NAME = /^[0-9a-f]{64}\.[a-z0-9]{2,5}$/

/**
 * Each user uploads into their own folder, so nobody can overwrite (or pre-seed) a file another
 * user's project or a catalog template points at. Content-hash names still dedupe within it.
 */
export function userAssetPrefix(userId: string): string {
  return `${PROJECT_ASSET_BLOB_PREFIX}${userId}/`
}

export function isUserAssetPathname(pathname: string, userId: string): boolean {
  const prefix = userAssetPrefix(userId)
  return pathname.startsWith(prefix) && CONTENT_NAME.test(pathname.slice(prefix.length))
}

export function isContentName(name: string): boolean {
  return CONTENT_NAME.test(name)
}

/**
 * The public host of this deployment's Blob store, read from the read-write token
 * (`vercel_blob_rw_<storeId>_<secret>`). Null when there is no token or its format is unknown.
 */
function ownStoreHost(): string | null {
  const storeId = process.env.BLOB_READ_WRITE_TOKEN?.match(/^vercel_blob_rw_([a-z0-9]+)_/i)?.[1]
  return storeId ? `${storeId.toLowerCase()}.public.blob.vercel-storage.com` : null
}

/** A project file URL in this deployment's own Blob store (any store if that can't be told). */
export function isOwnProjectAssetUrl(value: unknown): value is string {
  if (!isProjectAssetBlobUrl(value)) return false
  const host = ownStoreHost()
  return host === null || new URL(value).hostname === host
}
