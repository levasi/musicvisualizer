/**
 * Stored project files are served by the app at `/api/files/<userId>/<sha256>.<ext>` (store
 * pathname `files/<userId>/<sha256>.<ext>`), after a check of who may see them. Shared by the
 * browser and the server.
 */
export const FILE_URL_PREFIX = '/api/files/'
export const USER_FILES_PREFIX = 'files/'
const STAGING_PREFIX = 'staging/'

const USER_ID = /^[A-Za-z0-9-]{1,64}$/
const FILE_NAME = /^[0-9a-f]{64}\.[a-z0-9]{2,5}$/
const PREVIEW_NAME = /^([0-9a-f]{64})\.preview\.webp$/
export const SHA256_HEX = /^[0-9a-f]{64}$/
export const FILE_EXTENSION = /^[a-z0-9]{2,5}$/

export function filePathname(userId: string, name: string): string {
  return `${USER_FILES_PREFIX}${userId}/${name}`
}

/** Where the browser uploads a file before the server stores (and converts) it. */
export function userStagingPrefix(userId: string): string {
  return `${STAGING_PREFIX}${userId}/`
}

export function stagingPathname(userId: string, hash: string, ext: string): string {
  return `${userStagingPrefix(userId)}${hash}.${ext}`
}

export function isStagingPathname(pathname: string, userId: string): boolean {
  const prefix = userStagingPrefix(userId)
  return pathname.startsWith(prefix) && FILE_NAME.test(pathname.slice(prefix.length))
}

export function fileUrl(pathname: string): string {
  return FILE_URL_PREFIX + pathname.slice(USER_FILES_PREFIX.length)
}

export function previewPathname(pathname: string): string {
  return pathname.replace(/\.webp$/, '.preview.webp')
}

/** A stored file's URL split into its parts; null for anything else (previews included). */
export function parseFileUrl(
  value: unknown,
): { userId: string; name: string; pathname: string } | null {
  if (typeof value !== 'string' || !value.startsWith(FILE_URL_PREFIX)) return null
  const [userId = '', name = '', ...rest] = value.slice(FILE_URL_PREFIX.length).split('/')
  if (rest.length > 0 || !USER_ID.test(userId) || !FILE_NAME.test(name)) return null
  return { userId, name, pathname: filePathname(userId, name) }
}

export function isFileUrl(value: unknown): value is string {
  return parseFileUrl(value) !== null
}

/** The served pathname for `/api/files/<userId>/<name>`, previews included; null if invalid. */
export function servedPathname(userId: string, name: string): { pathname: string; main: string } | null {
  if (!USER_ID.test(userId)) return null
  if (FILE_NAME.test(name)) {
    const pathname = filePathname(userId, name)
    return { pathname, main: pathname }
  }
  const preview = name.match(PREVIEW_NAME)
  if (preview) {
    const main = filePathname(userId, `${preview[1]}.webp`)
    return { pathname: previewPathname(main), main }
  }
  return null
}

/** The card-sized copy of a stored WebP image (the server falls back to the full file). */
export function filePreviewUrl(url: string): string {
  return isFileUrl(url) && url.endsWith('.webp') ? url.replace(/\.webp$/, '.preview.webp') : url
}
