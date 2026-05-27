/** In-memory blobs for layer image blob: URLs (same tab). Used when embedding projects. */
const blobsByUrl = new Map<string, Blob>()

export function registerImageBlobSource(url: string, blob: Blob) {
  if (!url.startsWith('blob:')) return
  blobsByUrl.set(url, blob)
}

export function getImageBlobSource(url: string): Blob | undefined {
  return blobsByUrl.get(url)
}

export function unregisterImageBlobSource(url: string) {
  blobsByUrl.delete(url)
}
