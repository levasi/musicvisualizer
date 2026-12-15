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
import type { VideoExportOptions } from '~/types/export'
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
      const exportId = `export-${Date.now()}-${Math.random().toString(36).slice(2)}`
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

        const saveResult = await saveExportBlob(
          blob,
          filename,
          exportOptions.fileHandle,
          exportOptions.directoryHandle,
          exportOptions.pickerDisplayPath,
        )
        if (saveResult.status === 'cancelled') {
          return null
        }
        if (saveResult.usedPicker) {
          await saveExportLocation(exportId, {
            directoryHandle: exportOptions.directoryHandle ?? undefined,
            fileHandle: saveResult.fileHandle,
          })
        }
        const message = saveResult.usedPicker
          ? `Saved to ${saveResult.destinationLabel}`
          : `Saved to Downloads as ${filename}`

        if (exportOptions.rememberSettings) {
          saveRememberedExportSettings(exportOptions)
        }

        appendExportHistory({
          id: exportId,
          filename,
          format: exportOptions.format,
          resolution: exportOptions.resolution,
          fps: exportOptions.fps,
          fileSizeBytes: blob.size,
          durationSec: exportDurationSec,
          savedAt: new Date().toISOString(),
          destinationLabel: saveResult.destinationLabel,
          savedViaPicker: saveResult.usedPicker,
        })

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
    stopExportEarly,
    isExporting: status !== 'idle',
  }
}
