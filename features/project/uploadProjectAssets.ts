import { upload } from '@vercel/blob/client'
import type { MusicVisualizerProject, ProjectAsset, ProjectAudio } from '~/types/project'
import { assetExtension, base64ToBlob } from '~/features/project/projectAssets'

/** Uploads at or above this size go in parts, so a slow connection can't stall one request. */
const MULTIPART_BYTES = 8 * 1024 * 1024
/** Re-check stored files with the server after this long (it deletes files unused for a day). */
const CACHE_MS = 60 * 60 * 1000

interface StoredFileInfo {
  url: string
  mime: string
}

interface CacheEntry {
  file: StoredFileInfo
  at: number
}

/**
 * Files stored this session, keyed by the inline data itself: saving again finds them without
 * decoding or hashing anything. (serializeSettingsAssets hands back the same string instance on
 * every save, so the lookup is cheap.)
 */
const storedByData = new Map<string, CacheEntry>()
/** The same, by SHA-256: identical files from different sources are stored once. */
const storedByHash = new Map<string, CacheEntry>()

function cached<K>(map: Map<K, CacheEntry>, key: K): StoredFileInfo | null {
  const entry = map.get(key)
  if (!entry) return null
  if (Date.now() - entry.at > CACHE_MS) {
    map.delete(key)
    return null
  }
  return entry.file
}

interface PendingFile {
  dataBase64: string
  blob: Blob
  hash: string
  ext: string
  apply: (file: StoredFileInfo) => void
}

interface LookupResult {
  /** `blob`: upload straight to the Blob store; `local`: to this app (local dev). */
  upload: 'blob' | 'local'
  /** The user's staging folder, where uploads go before they are committed. */
  stagingPrefix: string
  files: Record<string, StoredFileInfo>
}

async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function audioExtension(audio: ProjectAudio): string {
  const fromName = audio.name.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase()
  if (fromName) return fromName
  const subtype = audio.mime.split('/')[1]?.split(';')[0]?.toLowerCase()
  return subtype === 'mpeg' ? 'mp3' : subtype && /^[a-z0-9]{2,5}$/.test(subtype) ? subtype : 'bin'
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not store project files')
  return res.json()
}

async function uploadToStaging(lookup: LookupResult, entry: PendingFile): Promise<void> {
  if (lookup.upload === 'blob') {
    await upload(`${lookup.stagingPrefix}${entry.hash}.${entry.ext}`, entry.blob, {
      access: 'private',
      handleUploadUrl: '/api/files/upload',
      contentType: entry.blob.type || 'application/octet-stream',
      multipart: entry.blob.size >= MULTIPART_BYTES,
    })
    return
  }
  const res = await fetch(`/api/files/upload?hash=${entry.hash}&ext=${entry.ext}`, {
    method: 'PUT',
    body: entry.blob,
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not upload a project file')
}

/** Images come back as WebP: keep the file name in step with the type. */
function storedName(name: string, mime: string): string {
  return mime === 'image/webp' ? `${name.replace(/\.[^.]+$/, '')}.webp` : name
}

/**
 * Store a project's inline files (images, video, audio) and point the project at them, so a
 * save sends only a small JSON body. Files are identified by the SHA-256 of their bytes: a file
 * already stored is reused, never uploaded twice. The server converts images to WebP once, when
 * they are first stored.
 */
export async function uploadProjectAssets(
  project: MusicVisualizerProject,
): Promise<MusicVisualizerProject> {
  const assets: Record<string, ProjectAsset> = { ...(project.assets ?? {}) }
  let audio: ProjectAudio | null = project.audio ? { ...project.audio } : null
  const pending: PendingFile[] = []

  const queue = async (
    file: ProjectAsset | ProjectAudio,
    ext: string,
    apply: (stored: StoredFileInfo) => void,
  ) => {
    const data = file.dataBase64!
    const known = cached(storedByData, data)
    if (known) return apply(known)
    const blob = base64ToBlob(file)
    pending.push({ dataBase64: data, blob, hash: await sha256Hex(blob), ext, apply })
  }

  for (const [id, asset] of Object.entries(assets)) {
    if (asset.dataBase64 === undefined) continue
    await queue(asset, assetExtension(asset), (stored) => {
      assets[id] = { name: storedName(asset.name, stored.mime), ...stored }
    })
  }
  if (audio?.dataBase64 !== undefined) {
    const current = audio
    await queue(current, audioExtension(current), (stored) => {
      audio = { name: current.name, ...stored }
    })
  }
  if (pending.length === 0) return { ...project, assets, audio }

  const unknown = [
    ...new Set(pending.filter((entry) => !cached(storedByHash, entry.hash)).map((entry) => entry.hash)),
  ]
  if (unknown.length > 0) {
    const lookup = await postJson<LookupResult>('/api/files/lookup', { hashes: unknown })
    for (const [hash, file] of Object.entries(lookup.files)) {
      storedByHash.set(hash, { file, at: Date.now() })
    }
    const toStore = new Map<string, PendingFile>()
    for (const entry of pending) {
      if (!storedByHash.has(entry.hash)) toStore.set(entry.hash, entry)
    }
    await Promise.all(
      [...toStore.values()].map(async (entry) => {
        await uploadToStaging(lookup, entry)
        const file = await postJson<StoredFileInfo>('/api/files/commit', {
          hash: entry.hash,
          ext: entry.ext,
          mime: entry.blob.type || 'application/octet-stream',
          size: entry.blob.size,
        })
        storedByHash.set(entry.hash, { file, at: Date.now() })
      }),
    )
  }

  for (const entry of pending) {
    const file = storedByHash.get(entry.hash)!.file
    storedByData.set(entry.dataBase64, { file, at: Date.now() })
    entry.apply(file)
  }
  return { ...project, assets, audio }
}
