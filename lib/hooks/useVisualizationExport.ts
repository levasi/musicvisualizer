'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createExportRecorder } from '@/engine/export/ExportRecorder'
import { downloadBlob, sanitizeFilename } from '@/utils/download'

export type ExportStatus = 'idle' | 'recording' | 'processing'

export function useVisualizationExport(options: {
  getCanvas: () => HTMLCanvasElement | null
  getAudioElement: () => HTMLAudioElement | null
  getTrackTitle: () => string
  isReady: () => boolean
  play: () => Promise<void>
  pause: () => void
  restart: () => void
  seekStart: () => void
}) {
  const [status, setStatus] = useState<ExportStatus>('idle')
  const statusRef = useRef<ExportStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const setExportStatus = useCallback((next: ExportStatus) => {
    statusRef.current = next
    setStatus(next)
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
    (audio: HTMLAudioElement) => {
      clearProgressTimer()
      progressTimerRef.current = setInterval(() => {
        if (audio.duration > 0) {
          setProgress(audio.currentTime / audio.duration)
        }
      }, 100)
    },
    [clearProgressTimer],
  )

  const exportFullVideo = useCallback(async () => {
    if (statusRef.current !== 'idle') return
    const canvas = options.getCanvas()
    const audio = options.getAudioElement()
    if (!canvas) {
      setError('Visualizer canvas is not ready.')
      return
    }
    if (!audio || !options.isReady()) {
      setError('Load audio before exporting.')
      return
    }

    setError(null)
    setExportStatus('recording')
    setProgress(0)

    const recorder = createExportRecorder({
      getCanvas: options.getCanvas,
      getAudioElement: options.getAudioElement,
    })
    recorderRef.current = recorder

    try {
      options.seekStart()
      options.pause()
      audio.currentTime = 0
      await new Promise((r) => setTimeout(r, 150))

      recorder.startRecording({ fps: 30, format: 'webm' })
      watchProgress(audio)

      await new Promise<void>((resolve) => {
        stopResolveRef.current = resolve
        const onEnded = () => {
          audio.removeEventListener('ended', onEnded)
          resolve()
        }
        audio.addEventListener('ended', onEnded)
        options.play().catch(() => resolve())
      })

      setExportStatus('processing')
      clearProgressTimer()

      const blob = await recorder.stopRecording()
      if (!blob || blob.size === 0) {
        throw new Error('Recording produced an empty file.')
      }

      const ext = blob.type.includes('webm') ? 'webm' : 'mp4'
      downloadBlob(blob, sanitizeFilename(options.getTrackTitle(), ext))
      setProgress(1)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.')
      options.pause()
    } finally {
      clearProgressTimer()
      recorderRef.current = null
      setExportStatus('idle')
      stopResolveRef.current = null
    }
  }, [clearProgressTimer, options, setExportStatus, watchProgress])

  const stopExportEarly = useCallback(async () => {
    if (statusRef.current !== 'recording') return
    options.pause()
    stopResolveRef.current?.()
  }, [options])

  useEffect(() => {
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
    exportFullVideo,
    stopExportEarly,
    isExporting: status !== 'idle',
  }
}
