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
} from '~/utils/projectAssets'
import { downloadBlob, sanitizeFilename } from '~/utils/download'
import { normalizeVisualizerSettings } from '~/utils/projectSettings'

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
      if (!assets[assetId]?.dataBase64) {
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
      if (!assets[assetId]?.dataBase64) {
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

export function parseProjectFile(json: string): MusicVisualizerProject {
  const raw = JSON.parse(json) as MusicVisualizerProject
  if (raw.version !== PROJECT_FILE_VERSION) {
    throw new Error(`Unsupported project version: ${raw.version}`)
  }
  if (!raw.settings || !raw.preset) {
    throw new Error('Invalid project file')
  }
  return raw
}

export function mergeProjectSettings(project: MusicVisualizerProject): VisualizerSettings {
  const hydrated = resolveSettingsAssets(project.settings, project.assets ?? {})
  return normalizeVisualizerSettings(hydrated)
}

export function projectAudioToFile(audio: ProjectAudio): File {
  const blob = base64ToBlob(audio)
  return new File([blob], audio.name, { type: audio.mime || blob.type })
}

export function downloadProjectFile(project: MusicVisualizerProject) {
  const json = JSON.stringify(project, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  downloadBlob(blob, sanitizeFilename(project.name, 'mvproj.json'))
}
