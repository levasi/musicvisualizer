import type { VisualizerPreset, VisualizerSettings } from '~/types/visualizer'

export const PROJECT_FILE_VERSION = 1 as const

/**
 * A file used by a project. It carries exactly one of:
 * - `dataBase64`: the bytes inline (local dev, exported files, unsaved drafts);
 * - `url`: a Vercel Blob URL under project-assets/ (projects saved to the account in production,
 *   which keeps requests under Vercel's 4.5 MB body limit).
 */
export interface ProjectAsset {
  mime: string
  name: string
  dataBase64?: string
  url?: string
}

export interface ProjectAudio {
  name: string
  mime: string
  dataBase64?: string
  url?: string
}

/** Portable studio snapshot (assets inline as base64, or stored in Vercel Blob). */
export interface MusicVisualizerProject {
  version: typeof PROJECT_FILE_VERSION
  name: string
  savedAt: string
  preset: VisualizerPreset
  settings: VisualizerSettings
  assets: Record<string, ProjectAsset>
  audio: ProjectAudio | null
}
