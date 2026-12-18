import { upload } from '@vercel/blob/client'
import type { MusicVisualizerProject, ProjectAsset, ProjectAudio } from '~/types/project'
import { assetExtension, base64ToBlob } from '~/features/project/projectAssets'

/** Uploads at or above this size go in parts, so a slow connection can't stall one request. */
const MULTIPART_BYTES = 8 * 1024 * 1024

/** `<sha256>.<ext>` → Blob URL, so saving again in the same session skips the lookup. */
const uploadedByName = new Map<string, string>()

interface PendingFile {
  file: ProjectAsset | ProjectAudio
  blob: Blob
  /** `<sha256>.<ext>`; the server decides the folder. */
  name: string
  apply: (url: string) => void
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

async function lookup(
  names: string[],
): Promise<{ enabled: boolean; prefix: string; urls: Record<string, string> }> {
  const res = await fetch('/api/assets/lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ names }),
  })
  if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Could not check project files')
  return res.json()
}

/**
 * Move a project's inline files (images, video, audio) to Vercel Blob and point the project at
 * them, so saving it sends only a small JSON body. Files are named by content hash: unchanged
 * files are found and reused, never uploaded twice.
 *
 * When the server has no Blob store (local dev) the project is returned unchanged and keeps its
 * files inline.
 */
export async function uploadProjectAssets(
  project: MusicVisualizerProject,
): Promise<MusicVisualizerProject> {
  const assets: Record<string, ProjectAsset> = { ...(project.assets ?? {}) }
  let audio: ProjectAudio | null = project.audio ? { ...project.audio } : null
  const pending: PendingFile[] = []

  for (const [id, asset] of Object.entries(assets)) {
    if (asset.dataBase64 === undefined) continue
    const blob = base64ToBlob(asset)
    pending.push({
      file: asset,
      blob,
      name: `${await sha256Hex(blob)}.${assetExtension(asset)}`,
      apply: (url) => {
        assets[id] = { mime: asset.mime, name: asset.name, url }
      },
    })
  }
  if (audio?.dataBase64 !== undefined) {
    const current = audio
    const blob = base64ToBlob(current)
    pending.push({
      file: current,
      blob,
      name: `${await sha256Hex(blob)}.${audioExtension(current)}`,
      apply: (url) => {
        audio = { name: current.name, mime: current.mime, url }
      },
    })
  }
  if (pending.length === 0) return project

  const unknown = pending.filter((entry) => !uploadedByName.has(entry.name))
  if (unknown.length === 0) {
    for (const entry of pending) entry.apply(uploadedByName.get(entry.name)!)
    return { ...project, assets, audio }
  }

  const { enabled, prefix, urls } = await lookup([...new Set(unknown.map((entry) => entry.name))])
  if (!enabled) return project
  for (const [name, url] of Object.entries(urls)) uploadedByName.set(name, url)

  const toUpload = new Map<string, PendingFile>()
  for (const entry of pending) {
    if (!uploadedByName.has(entry.name)) toUpload.set(entry.name, entry)
  }
  await Promise.all(
    [...toUpload.values()].map(async (entry) => {
      const result = await upload(`${prefix}${entry.name}`, entry.blob, {
        access: 'public',
        handleUploadUrl: '/api/assets/upload',
        contentType: entry.file.mime || 'application/octet-stream',
        multipart: entry.blob.size >= MULTIPART_BYTES,
      })
      uploadedByName.set(entry.name, result.url)
    }),
  )

  for (const entry of pending) entry.apply(uploadedByName.get(entry.name)!)
  return { ...project, assets, audio }
}
