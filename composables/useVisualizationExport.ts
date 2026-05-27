import { createExportRecorder } from '~/engine/export/ExportRecorder'
import { downloadBlob, sanitizeFilename } from '~/utils/download'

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
  const status = ref<ExportStatus>('idle')
  const progress = ref(0)
  const error = ref<string | null>(null)

  let recorder: ReturnType<typeof createExportRecorder> | null = null
  let progressTimer: ReturnType<typeof setInterval> | null = null
  let stopResolve: (() => void) | null = null

  function clearProgressTimer() {
    if (progressTimer) {
      clearInterval(progressTimer)
      progressTimer = null
    }
  }

  function watchProgress(audio: HTMLAudioElement) {
    clearProgressTimer()
    progressTimer = setInterval(() => {
      if (audio.duration > 0) {
        progress.value = audio.currentTime / audio.duration
      }
    }, 100)
  }

  async function exportFullVideo() {
    if (status.value !== 'idle') return
    const canvas = options.getCanvas()
    const audio = options.getAudioElement()
    if (!canvas) {
      error.value = 'Visualizer canvas is not ready.'
      return
    }
    if (!audio || !options.isReady()) {
      error.value = 'Load audio before exporting.'
      return
    }

    error.value = null
    status.value = 'recording'
    progress.value = 0

    recorder = createExportRecorder({
      getCanvas: options.getCanvas,
      getAudioElement: options.getAudioElement,
    })

    try {
      options.seekStart()
      options.pause()
      audio.currentTime = 0
      await new Promise(r => setTimeout(r, 150))

      recorder.startRecording({ fps: 30, format: 'webm' })
      watchProgress(audio)

      await new Promise<void>((resolve) => {
        stopResolve = resolve
        const onEnded = () => {
          audio.removeEventListener('ended', onEnded)
          resolve()
        }
        audio.addEventListener('ended', onEnded)
        options.play().catch(() => resolve())
      })

      status.value = 'processing'
      clearProgressTimer()

      const blob = await recorder.stopRecording()
      if (!blob || blob.size === 0) {
        throw new Error('Recording produced an empty file.')
      }

      const ext = blob.type.includes('webm') ? 'webm' : 'mp4'
      downloadBlob(blob, sanitizeFilename(options.getTrackTitle(), ext))
      progress.value = 1
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Export failed.'
      options.pause()
    } finally {
      clearProgressTimer()
      recorder = null
      status.value = 'idle'
      stopResolve = null
    }
  }

  async function stopExportEarly() {
    if (status.value !== 'recording') return
    options.pause()
    stopResolve?.()
  }

  async function exportSnapshot() {
    const canvas = options.getCanvas()
    if (!canvas) {
      error.value = 'Canvas not ready.'
      return
    }
    error.value = null
    const rec = createExportRecorder({ getCanvas: options.getCanvas })
    const blob = await rec.captureFrame()
    if (blob) {
      downloadBlob(blob, sanitizeFilename(options.getTrackTitle(), 'png'))
    }
  }

  onUnmounted(() => {
    clearProgressTimer()
    if (status.value === 'recording') {
      recorder?.stopRecording()
      options.pause()
    }
  })

  return {
    status,
    progress,
    error,
    exportFullVideo,
    stopExportEarly,
    exportSnapshot,
    isExporting: computed(() => status.value !== 'idle'),
  }
}
