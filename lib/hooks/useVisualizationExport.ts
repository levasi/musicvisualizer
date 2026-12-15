'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createExportRecorder } from '@/engine/export/ExportRecorder'
import { useRemotionExport, type ExportStatus } from '@/lib/hooks/useRemotionExport'
import type { VideoExportOptions } from '@/types/export'
import { saveExportBlob } from '@/features/export/exportSave'
import { saveExportLocation } from '@/features/export/exportLocationStore'
import { appendExportHistory } from '@/features/export/exportHistory'
import { saveRememberedExportSettings } from '@/features/export/exportSettings'
import { sanitizeFilename } from '@/utils/download'
import { getExportErrorMessage } from '@/features/export/exportErrors'

export type { ExportStatus }

function useMediaRecorderExport(options: {
  getCanvas: () => HTMLCanvasElement | null
  getAudioElement: () => HTMLAudioElement | null
  isReady: () => boolean
  play: () => Promise<void>
  pause: () => void
  seekStart: () => void
  enabled: boolean
}) {
  const [status, setStatus] = useState<ExportStatus>('idle')
  const statusRef = useRef<ExportStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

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

  const recorderRef = useRef<ReturnType<typeof createExportRecorder> | null>(null)
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const stopResolveRef = useRef<(() => void) | null>(null)

  const clearProgressTimer = useCallback(() => {
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current)
      progressTimerRef.current = null
    }
  }, [])

  const watchProgress = useCallback(
    (audio: HTMLAudioElement, trimEndSec: number) => {
      clearProgressTimer()
      progressTimerRef.current = setInterval(() => {
        const span = Math.max(0.001, trimEndSec)
        setProgress(Math.min(1, audio.currentTime / span))
      }, 100)
    },
    [clearProgressTimer],
  )

  const exportFullVideo = useCallback(
    async (exportOptions: VideoExportOptions) => {
      if (!options.enabled || statusRef.current !== 'idle') return null
      const canvas = options.getCanvas()
      const audio = options.getAudioElement()
      if (!canvas) {
        setError('Visualizer canvas is not ready.')
        return null
      }
      if (!audio || !options.isReady()) {
        setError('Load audio before exporting.')
        return null
      }

      setError(null)
      setSuccessMessage(null)
      setExportStatus('recording')
      setProgress(0)

      const recorder = createExportRecorder({
        getCanvas: options.getCanvas,
        getAudioElement: options.getAudioElement,
      })
      recorderRef.current = recorder

      const filename = sanitizeFilename(
        exportOptions.filename.replace(/\.[^/.]+$/, ''),
        'webm',
      )

      try {
        options.pause()
        audio.currentTime = exportOptions.trimStartSec
        await new Promise((r) => setTimeout(r, 150))

        recorder.startRecording({ fps: exportOptions.fps, format: 'webm' })
        watchProgress(audio, exportOptions.trimEndSec)

        await new Promise<void>((resolve) => {
          stopResolveRef.current = resolve
          const onEnded = () => {
            audio.removeEventListener('ended', onEnded)
            resolve()
          }
          const onTimeUpdate = () => {
            if (audio.currentTime >= exportOptions.trimEndSec) {
              audio.removeEventListener('timeupdate', onTimeUpdate)
              audio.pause()
              resolve()
            }
          }
          audio.addEventListener('ended', onEnded)
          audio.addEventListener('timeupdate', onTimeUpdate)
          options.play().catch(() => resolve())
        })

        setExportStatus('processing')
        clearProgressTimer()

        const blob = await recorder.stopRecording()
        if (!blob || blob.size === 0) {
          throw new Error('Recording produced an empty file.')
        }

        const legacyExportId = `legacy-${Date.now()}`
        const saveResult = await saveExportBlob(
          blob,
          filename,
          exportOptions.destination === 'picker' ? exportOptions.fileHandle : null,
          exportOptions.destination === 'picker' ? exportOptions.directoryHandle : null,
          exportOptions.destination === 'picker' ? exportOptions.pickerDisplayPath : null,
        )

        if (saveResult.status === 'cancelled') {
          return null
        }

        if (saveResult.usedPicker) {
          await saveExportLocation(legacyExportId, {
            directoryHandle: exportOptions.directoryHandle ?? undefined,
            fileHandle: saveResult.fileHandle,
          })
        }

        if (exportOptions.rememberSettings) {
          saveRememberedExportSettings(exportOptions)
        }

        appendExportHistory({
          id: legacyExportId,
          filename,
          format: 'webm',
          resolution: exportOptions.resolution,
          fps: exportOptions.fps,
          fileSizeBytes: blob.size,
          durationSec: exportOptions.trimEndSec - exportOptions.trimStartSec,
          savedAt: new Date().toISOString(),
          destinationLabel: saveResult.destinationLabel,
          savedViaPicker: saveResult.usedPicker,
        })

        const message = saveResult.usedPicker
          ? `Saved to ${saveResult.destinationLabel}`
          : `Saved to Downloads as ${filename}`

        setProgress(1)
        setSuccessMessage(message)
        return { successMessage: message }
      } catch (e) {
        const message = getExportErrorMessage(e)
        if (message) setError(message)
        options.pause()
        return null
      } finally {
        clearProgressTimer()
        recorderRef.current = null
        setExportStatus('idle')
        stopResolveRef.current = null
      }
    },
    [clearProgressTimer, options, setExportStatus, watchProgress],
  )

  const stopExportEarly = useCallback(async () => {
    if (!options.enabled || statusRef.current !== 'recording') return
    options.pause()
    stopResolveRef.current?.()
  }, [options])

  useEffect(() => {
    if (!options.enabled) return
    return () => {
      clearProgressTimer()
      if (statusRef.current === 'recording') {
        recorderRef.current?.stopRecording()
        options.pause()
      }
    }
  }, [clearProgressTimer, options])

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

export function useVisualizationExport(options: {
  getCanvas: () => HTMLCanvasElement | null
  getAudioElement: () => HTMLAudioElement | null
  getAudioBlob: () => Promise<{ blob: Blob; name: string } | null>
  getSettings: () => import('@/types/visualizer').VisualizerSettings
  isReady: () => boolean
  play: () => Promise<void>
  pause: () => void
  restart: () => void
  seekStart: () => void
  preferRemotion?: boolean
}) {
  const preferRemotion = options.preferRemotion !== false

  const remotion = useRemotionExport({
    enabled: preferRemotion,
    getSettings: options.getSettings,
    getAudioBlob: options.getAudioBlob,
    isReady: options.isReady,
  })

  const legacy = useMediaRecorderExport({
    enabled: !preferRemotion,
    getCanvas: options.getCanvas,
    getAudioElement: options.getAudioElement,
    isReady: options.isReady,
    play: options.play,
    pause: options.pause,
    seekStart: options.seekStart,
  })

  // Image export renders through Remotion; canvas (non-WebGL) mode has no image export.
  return preferRemotion ? remotion : { ...legacy, exportImage: remotion.exportImage }
}
