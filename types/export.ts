import type { AspectRatio } from '~/types/visualizer'

export type ExportPlatformPreset =
  | 'custom'
  | 'youtube'
  | 'tiktok'
  | 'instagram-feed'
  | 'instagram-stories'

export type ExportFormat = 'mp4' | 'webm'
export type ExportResolution = '720p' | '1080p' | '4k'
export type ExportFps = 24 | 30 | 60
export type ExportQualityPreset = 'fast' | 'balanced' | 'high'
export type ExportDestination = 'downloads' | 'picker'
export type ExportRenderMode = 'browser' | 'cloud'

export interface VideoExportOptions {
  filename: string
  format: ExportFormat
  resolution: ExportResolution
  fps: ExportFps
  quality: ExportQualityPreset
  platformPreset: ExportPlatformPreset
  /** Export-only aspect ratio (from preset or project). */
  aspectRatio: AspectRatio
  destination: ExportDestination
  fileHandle: FileSystemFileHandle | null
  directoryHandle: FileSystemDirectoryHandle | null
  pickerDisplayPath: string | null
  trimStartSec: number
  trimEndSec: number
  transparent: boolean
  renderMode: ExportRenderMode
  rememberSettings: boolean
}

export interface ExportHistoryEntry {
  id: string
  filename: string
  format: ExportFormat
  resolution: ExportResolution
  fps: ExportFps
  fileSizeBytes: number
  durationSec: number
  savedAt: string
  destinationLabel: string
  savedViaPicker: boolean
}

export interface ExportEstimate {
  durationSec: number
  durationLabel: string
  fileSizeBytes: number
  fileSizeLabel: string
  renderSeconds: number
  renderLabel: string
}

export const EXPORT_RESOLUTION_SHORT_SIDE: Record<ExportResolution, number> = {
  '720p': 720,
  '1080p': 1080,
  '4k': 2160,
}

export const DEFAULT_VIDEO_EXPORT_OPTIONS: Omit<
  VideoExportOptions,
  'filename' | 'aspectRatio' | 'trimEndSec' | 'fileHandle'
> = {
  format: 'mp4',
  resolution: '1080p',
  fps: 30,
  quality: 'balanced',
  platformPreset: 'custom',
  destination: 'downloads',
  directoryHandle: null,
  pickerDisplayPath: null,
  trimStartSec: 0,
  transparent: false,
  renderMode: 'browser',
  rememberSettings: true,
}
