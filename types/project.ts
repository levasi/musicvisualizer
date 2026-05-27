import type { VisualizerPreset, VisualizerSettings } from '~/types/visualizer'

export const PROJECT_FILE_VERSION = 1 as const
export const PROJECT_FILE_EXTENSION = 'mvproj.json'

export interface ProjectAsset {
  mime: string
  name: string
  dataBase64: string
}

export interface ProjectAudio {
  name: string
  mime: string
  dataBase64: string
}

/** Portable studio snapshot (assets embedded as base64). */
export interface MusicVisualizerProject {
  version: typeof PROJECT_FILE_VERSION
  name: string
  savedAt: string
  preset: VisualizerPreset
  settings: VisualizerSettings
  assets: Record<string, ProjectAsset>
  audio: ProjectAudio | null
}
