import {
  PROJECT_FILE_VERSION,
  type MusicVisualizerProject,
  type ProjectAudio,
} from '~/types/project'
import type { VisualizerPreset, VisualizerSettings } from '~/types/visualizer'
import type { ImageLayer, VideoLayer } from '~/types/layers'
import {
  base64ToBlob,
  blobToBase64,
  isProjectAssetRef,
  resolveSettingsAssets,
  serializeSettingsAssets,
} from '~/features/project/projectAssets'
import { normalizeVisualizerSettings } from '~/features/project/projectSettings'

const MAX_AUDIO_BYTES = 80 * 1024 * 1024

function assertLayerMediaEmbedded(
  settings: VisualizerSettings,
  assets: Record<string, import('~/types/project').ProjectAsset>,
) {
  for (const layer of settings.layers ?? []) {
    if (layer.type === 'image') {
      const img = layer as ImageLayer
      if (!img.imageUrl) continue
      if (!isProjectAssetRef(img.imageUrl)) {
        throw new Error(
          `Image layer “${layer.name}” was not embedded. Re-upload the image and save again.`,
        )
      }
      const assetId = img.imageUrl.slice('asset://'.length)
      if (!assets[assetId]?.dataBase64 && !assets[assetId]?.url) {
        throw new Error(`Image layer “${layer.name}” is missing embedded data.`)
      }
      continue
    }
    if (layer.type === 'video') {
      const video = layer as VideoLayer
      if (!video.videoUrl) continue
      if (!isProjectAssetRef(video.videoUrl)) {
        throw new Error(
          `Video layer “${layer.name}” was not embedded. Re-upload the video and save again.`,
        )
      }
      const assetId = video.videoUrl.slice('asset://'.length)
      if (!assets[assetId]?.dataBase64 && !assets[assetId]?.url) {
        throw new Error(`Video layer “${layer.name}” is missing embedded data.`)
      }
    }
  }
}

/** Audio loaded from a stored file: saving again points at it instead of re-uploading. */
const storedAudio = new WeakMap<Blob, ProjectAudio>()
/** Base64 of audio already read once (the editor hands back the same Blob on every save). */
const inlineAudio = new WeakMap<Blob, string>()

export async function buildProjectFile(params: {
  name: string
  preset: VisualizerPreset
  settings: VisualizerSettings
  audioBlob: Blob | null
  audioName?: string
}): Promise<MusicVisualizerProject> {
  const normalized = normalizeVisualizerSettings(params.settings)
  const { settings, assets } = await serializeSettingsAssets(normalized)
  assertLayerMediaEmbedded(settings, assets)

  let audio: ProjectAudio | null = null
  const audioBlob = params.audioBlob
  if (audioBlob && audioBlob.size > 0) {
    if (audioBlob.size > MAX_AUDIO_BYTES) {
      throw new Error('Audio file is too large to embed (max 80 MB). Use a shorter track or export without audio.')
    }
    const name = params.audioName ?? 'audio'
    const stored = storedAudio.get(audioBlob)
    if (stored) {
      audio = { ...stored, name }
    } else {
      let dataBase64 = inlineAudio.get(audioBlob)
      if (dataBase64 === undefined) {
        dataBase64 = await blobToBase64(audioBlob)
        inlineAudio.set(audioBlob, dataBase64)
      }
      audio = { name, mime: audioBlob.type || 'audio/mpeg', dataBase64 }
    }
  }

  return {
    version: PROJECT_FILE_VERSION,
    name: params.name.trim() || 'Untitled project',
    savedAt: new Date().toISOString(),
    preset: params.preset,
    settings,
    assets,
    audio,
  }
}

export function mergeProjectSettings(project: MusicVisualizerProject): VisualizerSettings {
  const hydrated = resolveSettingsAssets(project.settings, project.assets ?? {})
  return normalizeVisualizerSettings(hydrated)
}

export async function projectAudioToFile(audio: ProjectAudio): Promise<File> {
  let blob: Blob
  if (audio.url) {
    const res = await fetch(audio.url)
    if (!res.ok) throw new Error(`Could not load the project audio “${audio.name}”.`)
    blob = await res.blob()
  } else {
    blob = base64ToBlob(audio)
  }
  const file = new File([blob], audio.name, { type: audio.mime || blob.type })
  if (audio.url) storedAudio.set(file, { name: audio.name, mime: audio.mime, url: audio.url })
  return file
}

/**
 * The project with every stored file downloaded inline, for a standalone JSON file (a template
 * export) that must not depend on this server's file storage.
 */
export async function inlineProjectFiles(project: MusicVisualizerProject): Promise<MusicVisualizerProject> {
  const inline = async <T extends { url?: string; dataBase64?: string; mime: string }>(file: T): Promise<T> => {
    if (!file.url) return file
    const res = await fetch(file.url)
    if (!res.ok) throw new Error('Could not download a project file for the export.')
    const blob = await res.blob()
    const inlined = { ...file, mime: blob.type || file.mime, dataBase64: await blobToBase64(blob) }
    delete inlined.url
    return inlined
  }
  const assets = Object.fromEntries(
    await Promise.all(
      Object.entries(project.assets ?? {}).map(async ([id, asset]) => [id, await inline(asset)] as const),
    ),
  )
  return { ...project, assets, audio: project.audio ? await inline(project.audio) : null }
}
