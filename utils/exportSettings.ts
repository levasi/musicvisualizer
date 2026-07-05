import type { AspectRatio } from '~/types/visualizer'
import {
  DEFAULT_VIDEO_EXPORT_OPTIONS,
  EXPORT_RESOLUTION_SHORT_SIDE,
  type ExportEstimate,
  type ExportFps,
  type ExportPlatformPreset,
  type ExportQualityPreset,
  type ExportResolution,
  type VideoExportOptions,
} from '~/types/export'
import { exportDimensionsForAspect } from '~/engine/export/exportDimensions'
import { formatTrackTime } from '~/utils/formatTrackTime'

const STORAGE_KEY = 'mv-export-settings-v1'

export interface PlatformPresetConfig {
  label: string
  description: string
  aspectRatio: AspectRatio
  resolution: ExportResolution
  fps: ExportFps
  format: VideoExportOptions['format']
}

export const EXPORT_PLATFORM_PRESETS: Record<ExportPlatformPreset, PlatformPresetConfig> = {
  custom: {
    label: 'Custom',
    description: 'Use project aspect ratio and manual settings',
    aspectRatio: '16:9',
    resolution: '1080p',
    fps: 30,
    format: 'mp4',
  },
  youtube: {
    label: 'YouTube',
    description: '16:9 · 1080p · 30fps',
    aspectRatio: '16:9',
    resolution: '1080p',
    fps: 30,
    format: 'mp4',
  },
  tiktok: {
    label: 'TikTok / Reels',
    description: '9:16 · 1080p · 30fps',
    aspectRatio: '9:16',
    resolution: '1080p',
    fps: 30,
    format: 'mp4',
  },
  'instagram-feed': {
    label: 'Instagram Feed',
    description: '1:1 · 1080p · 30fps',
    aspectRatio: '1:1',
    resolution: '1080p',
    fps: 30,
    format: 'mp4',
  },
  'instagram-stories': {
    label: 'Instagram Stories',
    description: '9:16 · 1080p · 30fps',
    aspectRatio: '9:16',
    resolution: '1080p',
    fps: 30,
    format: 'mp4',
  },
}

export const EXPORT_QUALITY_TO_REMOTION: Record<
  ExportQualityPreset,
  'low' | 'medium' | 'high'
> = {
  fast: 'low',
  balanced: 'medium',
  high: 'high',
}

export function resolutionShortSide(resolution: ExportResolution): number {
  return EXPORT_RESOLUTION_SHORT_SIDE[resolution]
}

export function exportAspectForOptions(
  platformPreset: ExportPlatformPreset,
  projectAspect: AspectRatio,
): AspectRatio {
  if (platformPreset === 'custom') return projectAspect
  return EXPORT_PLATFORM_PRESETS[platformPreset].aspectRatio
}

export function applyPlatformPreset(
  preset: ExportPlatformPreset,
  projectAspect: AspectRatio,
): Pick<VideoExportOptions, 'aspectRatio' | 'resolution' | 'fps' | 'format' | 'platformPreset'> {
  if (preset === 'custom') {
    return {
      platformPreset: 'custom',
      aspectRatio: projectAspect,
      resolution: DEFAULT_VIDEO_EXPORT_OPTIONS.resolution,
      fps: DEFAULT_VIDEO_EXPORT_OPTIONS.fps,
      format: DEFAULT_VIDEO_EXPORT_OPTIONS.format,
    }
  }
  const config = EXPORT_PLATFORM_PRESETS[preset]
  return {
    platformPreset: preset,
    aspectRatio: config.aspectRatio,
    resolution: config.resolution,
    fps: config.fps,
    format: config.format,
  }
}

export function defaultExportFilename(trackTitle: string, format: VideoExportOptions['format']) {
  const base = trackTitle.trim().replace(/\.[^/.]+$/, '').replace(/[^\w\s-]/g, '').replace(/\s+/g, '-')
  return `${base || 'visualizer-export'}.${format}`
}

export function estimateExport(
  durationSec: number,
  trimStartSec: number,
  trimEndSec: number,
  options: Pick<VideoExportOptions, 'resolution' | 'fps' | 'quality' | 'aspectRatio' | 'format'>,
): ExportEstimate {
  const activeDuration = Math.max(0, trimEndSec - trimStartSec)
  const { width, height } = exportDimensionsForAspect(
    options.aspectRatio,
    resolutionShortSide(options.resolution),
  )
  const pixels = width * height
  const bitrateMbps =
    options.quality === 'fast' ? 4 : options.quality === 'balanced' ? 8 : 14
  const videoBytes = (activeDuration * bitrateMbps * 1_000_000) / 8
  const audioBytes = activeDuration * 192_000 / 8
  const fileSizeBytes = Math.round(videoBytes + audioBytes)

  const bakeSeconds = activeDuration * 0.35
  const renderSeconds = activeDuration * options.fps * 0.018 * (pixels / (1920 * 1080))
  const totalRenderSeconds = Math.max(5, Math.round(bakeSeconds + renderSeconds))

  return {
    durationSec: activeDuration,
    durationLabel: formatTrackTime(activeDuration),
    fileSizeBytes,
    fileSizeLabel: formatFileSize(fileSizeBytes),
    renderSeconds: totalRenderSeconds,
    renderLabel: formatRenderTime(totalRenderSeconds),
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(0)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

function formatRenderTime(seconds: number): string {
  if (seconds < 60) return `~${seconds}s`
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return secs > 0 ? `~${mins}m ${secs}s` : `~${mins}m`
}

export function loadRememberedExportSettings(): Partial<VideoExportOptions> | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as Partial<VideoExportOptions>
  } catch {
    return null
  }
}

export function saveRememberedExportSettings(options: VideoExportOptions) {
  if (typeof window === 'undefined' || !options.rememberSettings) return
  const { fileHandle: _fh, filename: _fn, trimEndSec: _te, pickerDisplayPath: _pd, ...rest } = options
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rest))
}
