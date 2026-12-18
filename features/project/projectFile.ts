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
  if (params.audioBlob && params.audioBlob.size > 0) {
    if (params.audioBlob.size > MAX_AUDIO_BYTES) {
      throw new Error('Audio file is too large to embed (max 80 MB). Use a shorter track or export without audio.')
    }
    audio = {
      name: params.audioName ?? 'audio',
      mime: params.audioBlob.type || 'audio/mpeg',
      dataBase64: await blobToBase64(params.audioBlob),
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
  return new File([blob], audio.name, { type: audio.mime || blob.type })
}
