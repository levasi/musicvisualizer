import type { ExportRecorder } from '~/types/visualizer'

export interface ExportRecorderOptions {
  getCanvas: () => HTMLCanvasElement | null
  getAudioElement?: () => HTMLAudioElement | null
}

function pickMimeType(preferred?: 'webm' | 'mp4'): string {
  const candidates = preferred === 'mp4'
    ? ['video/mp4', 'video/webm;codecs=vp9', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime
  }
  return 'video/webm'
}

function buildCombinedStream(
  canvas: HTMLCanvasElement,
  audio: HTMLAudioElement | null,
  fps: number,
): MediaStream {
  const videoStream = canvas.captureStream(fps)
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()]

  if (audio && 'captureStream' in audio && typeof audio.captureStream === 'function') {
    const audioStream = (audio as HTMLMediaElement & { captureStream(): MediaStream }).captureStream()
    tracks.push(...audioStream.getAudioTracks())
  }

  return new MediaStream(tracks)
}

/**
 * Records canvas visualization + audio into WebM (or supported container).
 */
export function createExportRecorder(options: ExportRecorderOptions): ExportRecorder {
  let recorder: MediaRecorder | null = null
  let chunks: Blob[] = []
  let mimeType = 'video/webm'

  return {
    startRecording(opts) {
      const canvas = options.getCanvas()
      if (!canvas) throw new Error('Canvas not available for export')

      const fps = opts?.fps ?? 30
      const audio = options.getAudioElement?.() ?? null
      const stream = buildCombinedStream(canvas, audio, fps)

      mimeType = pickMimeType(opts?.format)
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 8_000_000,
      })
      chunks = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      recorder.start(500)
    },

    async stopRecording() {
      if (!recorder || recorder.state === 'inactive') return null

      return new Promise((resolve) => {
        recorder!.onstop = () => {
          const blob = chunks.length ? new Blob(chunks, { type: mimeType }) : null
          recorder = null
          chunks = []
          resolve(blob)
        }
        if (recorder!.state === 'recording') {
          recorder!.stop()
        } else {
          resolve(null)
        }
      })
    },

    async captureFrame() {
      const canvas = options.getCanvas()
      if (!canvas) return null
      return new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/png')
      })
    },
  }
}
