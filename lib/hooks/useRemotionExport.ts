'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { bakeAudioFrames, decodeAudioBlob } from '~/engine/export/audioBake'
import {
  clearExportBake,
  setExportBake,
} from '~/engine/export/exportBakeCache'
import {
  durationInFrames,
  exportDimensionsForAspect,
} from '~/engine/export/exportDimensions'
import type {
  ExportFileFormat,
  ExportHistoryEntry,
  ImageExportOptions,
  VideoExportOptions,
} from '~/types/export'
import type { VisualizerSettings } from '~/types/visualizer'
import { appendExportHistory } from '~/features/export/exportHistory'
import {
  saveRememberedExportSettings,
  EXPORT_QUALITY_TO_REMOTION,
  resolutionShortSide,
} from '~/features/export/exportSettings'
import { saveExportBlob } from '~/features/export/exportSave'
import { saveExportLocation } from '~/features/export/exportLocationStore'
import { sanitizeFilename } from '~/utils/download'
import { getExportErrorMessage } from '~/features/export/exportErrors'
import { cloneVisualizerSettings } from '~/features/project/settingsClone'

export type ExportStatus = 'idle' | 'baking' | 'rendering' | 'recording' | 'processing'

/** Frame rate used to bake audio for a single-frame image export. */
const IMAGE_EXPORT_FPS = 30
/** Audio baked before an image export's frame so reactive smoothing has settled (≫ its time constant). */
const IMAGE_EXPORT_RUN_IN_SEC = 1

/**
 * Write an export to its destination, remember a picked location and log it in history.
 * Returns the success message, or null when the user cancelled the save dialog.
 */
async function saveAndRecordExport(params: {
  blob: Blob
  filename: string
  exportId: string
  destination: Pick<VideoExportOptions, 'fileHandle' | 'directoryHandle' | 'pickerDisplayPath'>
  history: Omit<ExportHistoryEntry, 'id' | 'filename' | 'fileSizeBytes' | 'savedAt' | 'destinationLabel' | 'savedViaPicker'>
}): Promise<string | null> {
  const { blob, filename, exportId, destination, history } = params
  const saveResult = await saveExportBlob(
    blob,
    filename,
    destination.fileHandle,
    destination.directoryHandle,
    destination.pickerDisplayPath,
  )
  if (saveResult.status === 'cancelled') return null
  if (saveResult.usedPicker) {
    await saveExportLocation(exportId, {
      directoryHandle: destination.directoryHandle ?? undefined,
      fileHandle: saveResult.fileHandle,
    })
  }
  appendExportHistory({
    ...history,
    id: exportId,
    filename,
    fileSizeBytes: blob.size,
    savedAt: new Date().toISOString(),
    destinationLabel: saveResult.destinationLabel,
    savedViaPicker: saveResult.usedPicker,
  })
  return saveResult.usedPicker
    ? `Saved to ${saveResult.destinationLabel}`
    : `Saved to Downloads as ${filename}`
}

function newExportId() {
  return `export-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export interface ExportResult {
  successMessage: string
}

export function useRemotionExport(options: {
  getSettings: () => VisualizerSettings
  getAudioBlob: () => Promise<{ blob: Blob; name: string } | null>
  isReady: () => boolean
  enabled?: boolean
}) {
  const [status, setStatus] = useState<ExportStatus>('idle')
  const statusRef = useRef<ExportStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const setExportStatus = useCallback((next: ExportStatus) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const clearSuccessMessage = useCallback(() => {
    setSuccessMessage(null)
  }, [])

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  const exportFullVideo = useCallback(
    async (exportOptions: VideoExportOptions): Promise<ExportResult | null> => {
      if (!options.enabled || statusRef.current !== 'idle') return null
      if (!options.isReady()) {
        setError('Load audio before exporting.')
        return null
      }

      if (exportOptions.renderMode === 'cloud') {
        setError('Cloud render is not available yet. Use browser export for now.')
        return null
      }

      const audioPack = await options.getAudioBlob()
      if (!audioPack) {
        setError('Audio file is not available.')
        return null
      }

      let settings = cloneVisualizerSettings(options.getSettings())
      settings.selectedLayerId = null

      const { width, height } = exportDimensionsForAspect(
        exportOptions.aspectRatio,
        resolutionShortSide(exportOptions.resolution),
      )
      const fps = exportOptions.fps
      const exportId = newExportId()
      const audioSrc = URL.createObjectURL(audioPack.blob)
      const abort = new AbortController()
      abortRef.current = abort

      setError(null)
      setSuccessMessage(null)
      setProgress(0)
      setExportStatus('baking')

      const filename = sanitizeFilename(
        exportOptions.filename.replace(/\.[^/.]+$/, ''),
        exportOptions.format,
      )

      try {
        const audioBuffer = await decodeAudioBlob(audioPack.blob)
        if (abort.signal.aborted) return null

        const trimEndSec = Math.min(exportOptions.trimEndSec, audioBuffer.duration)
        const exportDurationSec = Math.max(0, trimEndSec - exportOptions.trimStartSec)

        const baked = await bakeAudioFrames({
          audioBuffer,
          settings,
          fps,
          trimStartSec: exportOptions.trimStartSec,
          trimEndSec,
          signal: abort.signal,
          onProgress: (p) => setProgress(p * 0.35),
        })

        if (exportOptions.transparent) {
          settings = { ...settings, backgroundColor: '#00000000' }
        }

        setExportBake(exportId, baked)
        setExportStatus('rendering')

        const totalFrames = durationInFrames(exportDurationSec, fps)
        const trimBeforeFrames = Math.round(exportOptions.trimStartSec * fps)
        const trimAfterFrames = Math.round(trimEndSec * fps)

        // Pixi touches `navigator` at import time — load Remotion composition only in the browser.
        const { VisualizerComposition } = await import('~/remotion/VisualizerComposition')
        // Remotion's renderer is large; load it only when an export actually starts.
        const { renderMediaOnWeb } = await import('@remotion/web-renderer')

        const { getBlob } = await renderMediaOnWeb({
          composition: {
            id: 'VisualizerExport',
            component: VisualizerComposition,
            durationInFrames: totalFrames,
            fps,
            width,
            height,
            calculateMetadata: null,
            defaultProps: {
              exportId,
              settings,
              audioSrc,
              width,
              height,
              transparent: exportOptions.transparent,
              trimBeforeFrames,
              trimAfterFrames,
            },
          },
          inputProps: {
            exportId,
            settings,
            audioSrc,
            width,
            height,
            transparent: exportOptions.transparent,
            trimBeforeFrames,
            trimAfterFrames,
          },
          container: exportOptions.format,
          transparent: exportOptions.transparent,
          videoBitrate: EXPORT_QUALITY_TO_REMOTION[exportOptions.quality],
          signal: abort.signal,
          onProgress: ({ progress: renderProgress }) => {
            setProgress(0.35 + renderProgress * 0.65)
          },
        })

        const blob = await getBlob()
        if (!blob || blob.size === 0) {
          throw new Error('Render produced an empty file.')
        }

        const message = await saveAndRecordExport({
          blob,
          filename,
          exportId,
          destination: exportOptions,
          history: {
            format: exportOptions.format,
            resolution: exportOptions.resolution,
            fps: exportOptions.fps,
            durationSec: exportDurationSec,
          },
        })
        if (message === null) return null

        if (exportOptions.rememberSettings) {
          saveRememberedExportSettings(exportOptions)
        }

        setProgress(1)
        setSuccessMessage(message)
        return { successMessage: message }
      } catch (e) {
        const message = getExportErrorMessage(e)
        if (message) setError(message)
        return null
      } finally {
        clearExportBake(exportId)
        URL.revokeObjectURL(audioSrc)
        abortRef.current = null
        setExportStatus('idle')
      }
    },
    [options, setExportStatus],
  )

  /** Render the frame at `timeSec` exactly as the video export would, and save it as an image. */
  const exportImage = useCallback(
    async (imageOptions: ImageExportOptions): Promise<ExportResult | null> => {
      if (!options.enabled || statusRef.current !== 'idle') return null
      if (!options.isReady()) {
        setError('Load audio before exporting.')
        return null
      }
      const audioPack = await options.getAudioBlob()
      if (!audioPack) {
        setError('Audio file is not available.')
        return null
      }

      let settings = cloneVisualizerSettings(options.getSettings())
      settings.selectedLayerId = null
      const transparent = imageOptions.transparent && imageOptions.format === 'png'
      if (transparent) settings = { ...settings, backgroundColor: '#00000000' }

      const { width, height } = exportDimensionsForAspect(
        imageOptions.aspectRatio,
        resolutionShortSide(imageOptions.resolution),
      )
      const fps = IMAGE_EXPORT_FPS
      const exportId = newExportId()
      const audioSrc = URL.createObjectURL(audioPack.blob)
      const abort = new AbortController()
      abortRef.current = abort
      const extension: ExportFileFormat = imageOptions.format
      const filename = sanitizeFilename(
        imageOptions.filename.replace(/\.[^/.]+$/, ''),
        extension === 'jpeg' ? 'jpg' : extension,
      )

      setError(null)
      setSuccessMessage(null)
      setProgress(0)
      setExportStatus('baking')

      try {
        const audioBuffer = await decodeAudioBlob(audioPack.blob)
        if (abort.signal.aborted) return null

        // Bake a short run-in up to the playhead and render its last frame. The bake's reactive
        // smoothing starts from silence, so a single frame would show audio-reactive layers far
        // weaker than the same moment in a playing preview or a video export.
        const frameSec = 1 / fps
        const timeSec = Math.max(0, Math.min(imageOptions.timeSec, audioBuffer.duration - frameSec))
        const runInStartSec = Math.max(0, timeSec - IMAGE_EXPORT_RUN_IN_SEC)
        const baked = await bakeAudioFrames({
          audioBuffer,
          settings,
          fps,
          trimStartSec: runInStartSec,
          trimEndSec: timeSec + frameSec,
          signal: abort.signal,
          onProgress: (p) => setProgress(p * 0.6),
        })
        setExportBake(exportId, baked)
        setExportStatus('rendering')

        const { VisualizerComposition } = await import('~/remotion/VisualizerComposition')
        const { renderStillOnWeb } = await import('@remotion/web-renderer')
        const props = {
          exportId,
          settings,
          audioSrc,
          width,
          height,
          transparent,
          trimBeforeFrames: Math.round(runInStartSec * fps),
          trimAfterFrames: Math.round((timeSec + frameSec) * fps),
        }
        const lastFrame = baked.frames.length - 1
        if (lastFrame < 0) throw new Error('Nothing to render at this time.')
        const still = await renderStillOnWeb({
          composition: {
            id: 'VisualizerStill',
            component: VisualizerComposition,
            durationInFrames: lastFrame + 1,
            fps,
            width,
            height,
            calculateMetadata: null,
            defaultProps: props,
          },
          inputProps: props,
          frame: lastFrame,
          signal: abort.signal,
        })
        setProgress(0.9)
        const blob = await still.blob({
          format: imageOptions.format,
          ...(imageOptions.format === 'jpeg' ? { quality: 0.92 } : {}),
        })
        if (!blob || blob.size === 0) throw new Error('Render produced an empty image.')

        const message = await saveAndRecordExport({
          blob,
          filename,
          exportId,
          destination: imageOptions,
          history: {
            format: imageOptions.format,
            resolution: imageOptions.resolution,
            durationSec: 0,
          },
        })
        if (message === null) return null

        setProgress(1)
        setSuccessMessage(message)
        return { successMessage: message }
      } catch (e) {
        const message = getExportErrorMessage(e)
        if (message) setError(message)
        return null
      } finally {
        clearExportBake(exportId)
        URL.revokeObjectURL(audioSrc)
        abortRef.current = null
        setExportStatus('idle')
      }
    },
    [options, setExportStatus],
  )

  const stopExportEarly = useCallback(async () => {
    abortRef.current?.abort()
  }, [])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  return {
    status,
    progress,
    error,
    successMessage,
    clearSuccessMessage,
    clearError,
    exportFullVideo,
    exportImage,
    stopExportEarly,
    isExporting: status !== 'idle',
  }
}
