'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AspectRatio } from '@/types/visualizer'
import type {
  ExportDestination,
  ExportFps,
  ExportFormat,
  ExportHistoryEntry,
  ExportPlatformPreset,
  ExportQualityPreset,
  ExportResolution,
  VideoExportOptions,
} from '@/types/export'
import {
  applyPlatformPreset,
  defaultExportFilename,
  estimateExport,
  loadRememberedExportSettings,
} from '@/features/export/exportSettings'
import { loadExportHistory } from '@/features/export/exportHistory'
import { pickExportLocation } from '@/features/export/exportSave'
import { buildExportDisplayPath } from '@/features/export/exportPathResolver'

interface UseVideoExportFormOptions {
  trackTitle: string
  durationSec: number
  projectAspectRatio: AspectRatio
}

export function useVideoExportForm({
  trackTitle,
  durationSec,
  projectAspectRatio,
}: UseVideoExportFormOptions) {
  const [platformPreset, setPlatformPreset] = useState<ExportPlatformPreset>('custom')
  const [format, setFormat] = useState<ExportFormat>('mp4')
  const [resolution, setResolution] = useState<ExportResolution>('1080p')
  const [fps, setFps] = useState<ExportFps>(30)
  const [quality, setQuality] = useState<ExportQualityPreset>('balanced')
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(projectAspectRatio)
  const [destination, setDestination] = useState<ExportDestination>('downloads')
  const [filename, setFilename] = useState('')
  const [fileHandle, setFileHandle] = useState<FileSystemFileHandle | null>(null)
  const [directoryHandle, setDirectoryHandle] = useState<FileSystemDirectoryHandle | null>(null)
  const [pickerDisplayPath, setPickerDisplayPath] = useState<string | null>(null)
  const [trimStartSec, setTrimStartSec] = useState(0)
  const [trimEndSec, setTrimEndSec] = useState(0)
  const [transparent, setTransparent] = useState(false)
  const [renderMode, setRenderMode] = useState<'browser' | 'cloud'>('browser')
  const [rememberSettings, setRememberSettings] = useState(true)
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory] = useState<ExportHistoryEntry[]>([])
  const [initialized, setInitialized] = useState(false)

  const safeDuration = Math.max(0, durationSec)

  useEffect(() => {
    setAspectRatio(projectAspectRatio)
  }, [projectAspectRatio])

  useEffect(() => {
    if (safeDuration <= 0) return
    setTrimEndSec((prev) => (prev <= 0 ? safeDuration : Math.min(prev, safeDuration)))
  }, [safeDuration])

  useEffect(() => {
    if (initialized) return

    setHistory(loadExportHistory())
    const remembered = loadRememberedExportSettings()
    if (remembered) {
      if (remembered.platformPreset) setPlatformPreset(remembered.platformPreset)
      if (remembered.format) setFormat(remembered.format)
      if (remembered.resolution) setResolution(remembered.resolution)
      if (remembered.fps) setFps(remembered.fps)
      if (remembered.quality) setQuality(remembered.quality)
      if (remembered.destination) setDestination(remembered.destination)
      if (remembered.transparent != null) setTransparent(remembered.transparent)
      if (remembered.rememberSettings != null) setRememberSettings(remembered.rememberSettings)
      if (remembered.trimStartSec != null) setTrimStartSec(remembered.trimStartSec)
    }

    const initialFormat = remembered?.format ?? 'mp4'
    setFilename(defaultExportFilename(trackTitle, initialFormat))
    setInitialized(true)
  }, [initialized, trackTitle])

  useEffect(() => {
    if (platformPreset === 'custom') return
    const preset = applyPlatformPreset(platformPreset, projectAspectRatio)
    setAspectRatio(preset.aspectRatio)
    setResolution(preset.resolution)
    setFps(preset.fps)
    setFormat(preset.format)
    setFilename(defaultExportFilename(trackTitle, preset.format))
  }, [platformPreset, projectAspectRatio, trackTitle])

  useEffect(() => {
    setFilename((prev) => {
      const base = prev.replace(/\.[^/.]+$/, '') || trackTitle
      return defaultExportFilename(base, format)
    })
  }, [format, trackTitle])

  useEffect(() => {
    if (trimEndSec > safeDuration) setTrimEndSec(safeDuration)
    if (trimStartSec > trimEndSec) setTrimStartSec(Math.max(0, trimEndSec - 1))
  }, [safeDuration, trimEndSec, trimStartSec])

  const estimate = useMemo(
    () =>
      estimateExport(safeDuration, trimStartSec, trimEndSec || safeDuration, {
        resolution,
        fps,
        quality,
        aspectRatio,
        format,
      }),
    [aspectRatio, format, fps, quality, resolution, safeDuration, trimEndSec, trimStartSec],
  )

  const effectiveTrimEndSec = trimEndSec || safeDuration
  const isTrimDefault =
    trimStartSec <= 0 && Math.abs(effectiveTrimEndSec - safeDuration) < 0.05

  const resetTrim = useCallback(() => {
    setTrimStartSec(0)
    setTrimEndSec(safeDuration)
  }, [safeDuration])

  const pickerLabel = pickerDisplayPath
  const hasPickerLocation = Boolean(pickerDisplayPath)
  useEffect(() => {
    if (destination !== 'picker' || !directoryHandle || fileHandle) return
    const name = filename.trim() || defaultExportFilename(trackTitle, format)
    let cancelled = false
    void buildExportDisplayPath(directoryHandle, name).then((path) => {
      if (!cancelled) setPickerDisplayPath(path)
    })
    return () => {
      cancelled = true
    }
  }, [destination, directoryHandle, fileHandle, filename, trackTitle, format])

  const cloudRecommended = safeDuration > 300
  const canStart =
    Boolean(filename.trim()) &&
    !(destination === 'picker' && !directoryHandle && !fileHandle) &&
    safeDuration > 0

  const handlePickLocation = useCallback(async () => {
    const suggestedName = filename || defaultExportFilename(trackTitle, format)
    const pick = await pickExportLocation(suggestedName, format)
    if (!pick) return

    if (pick.kind === 'file') {
      setFileHandle(pick.handle)
      setDirectoryHandle(pick.directoryHandle)
      setFilename(pick.handle.name)
      setPickerDisplayPath(pick.displayPath)
    } else {
      setDirectoryHandle(pick.handle)
      setFileHandle(null)
      setPickerDisplayPath(pick.displayPath)
    }
    setDestination('picker')
  }, [filename, format, trackTitle])

  const buildOptions = useCallback((): VideoExportOptions => {
    return {
      filename,
      format,
      resolution,
      fps,
      quality,
      platformPreset,
      aspectRatio,
      destination,
      fileHandle: destination === 'picker' ? fileHandle : null,
      directoryHandle: destination === 'picker' ? directoryHandle : null,
      pickerDisplayPath: destination === 'picker' ? pickerDisplayPath : null,
      trimStartSec,
      trimEndSec: trimEndSec || safeDuration,
      transparent,
      renderMode,
      rememberSettings,
    }
  }, [
    aspectRatio,
    destination,
    directoryHandle,
    fileHandle,
    pickerDisplayPath,
    filename,
    format,
    fps,
    platformPreset,
    quality,
    rememberSettings,
    renderMode,
    resolution,
    safeDuration,
    transparent,
    trimEndSec,
    trimStartSec,
  ])

  const refreshHistory = useCallback(() => {
    setHistory(loadExportHistory())
  }, [])

  return {
    platformPreset,
    setPlatformPreset,
    format,
    setFormat,
    resolution,
    setResolution,
    fps,
    setFps,
    quality,
    setQuality,
    aspectRatio,
    destination,
    setDestination,
    filename,
    setFilename,
    fileHandle,
    setFileHandle,
    directoryHandle,
    setDirectoryHandle,
    trimStartSec,
    setTrimStartSec,
    trimEndSec,
    setTrimEndSec,
    isTrimDefault,
    resetTrim,
    transparent,
    setTransparent,
    renderMode,
    setRenderMode,
    rememberSettings,
    setRememberSettings,
    showHistory,
    setShowHistory,
    history,
    safeDuration,
    estimate,
    pickerLabel,
    pickerDisplayPath,
    setPickerDisplayPath,
    hasPickerLocation,
    cloudRecommended,
    canStart,
    handlePickLocation,
    buildOptions,
    refreshHistory,
  }
}
