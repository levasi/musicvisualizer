import { Texture } from 'pixi.js'
import type { CanvasSink, Input, WrappedCanvas } from 'mediabunny'
import { getActiveExportLog } from '~/features/export/exportLog'

/** Jumping further ahead than this restarts decoding at the target instead of decoding through. */
const RESTART_GAP_SEC = 2
const TIMESTAMP_EPSILON = 1e-6

/**
 * Frame-accurate video frames for offline export, decoded in order with WebCodecs.
 *
 * Seeking an <video> element per export frame waits on the browser's seek for every frame,
 * which is slow. Export asks for frames in increasing time order, so decoding sequentially
 * (with a small read-ahead) gives the same frames at a fraction of the cost. Loops and large
 * jumps restart decoding at the new position.
 */
export class OfflineVideoFrames {
  readonly texture: Texture
  readonly width: number
  readonly height: number
  readonly duration: number

  private readonly output: HTMLCanvasElement
  private readonly outputCtx: CanvasRenderingContext2D
  private iterator: AsyncGenerator<WrappedCanvas, void, unknown> | null = null
  private current: WrappedCanvas | null = null
  private next: WrappedCanvas | null = null
  private drawn: WrappedCanvas | null = null
  private ended = false
  private disposed = false
  /** Counters for the export log. */
  private readonly stats = {
    framesRequested: 0,
    framesDecoded: 0,
    framesShown: 0,
    restarts: 0,
    waitMs: 0,
    maxWaitMs: 0,
  }

  private constructor(
    private readonly input: Input,
    private readonly sink: CanvasSink,
    width: number,
    height: number,
    duration: number,
  ) {
    this.width = width
    this.height = height
    this.duration = duration
    this.output = document.createElement('canvas')
    this.output.width = width
    this.output.height = height
    const ctx = this.output.getContext('2d')
    if (!ctx) throw new Error('2D canvas unavailable for video frames')
    this.outputCtx = ctx
    this.texture = Texture.from(this.output)
  }

  /** Report this decoder's counters in the running export's log. */
  attachToExportLog(label: string, details: Record<string, unknown>) {
    getActiveExportLog()?.addSummary(`video ${label}`, () => ({
      mode: 'webcodecs',
      ...details,
      ...this.stats,
      waitMs: Math.round(this.stats.waitMs),
      maxWaitMs: Math.round(this.stats.maxWaitMs),
      avgWaitMs: Number((this.stats.waitMs / Math.max(1, this.stats.framesRequested)).toFixed(2)),
    }))
  }

  /** Returns null when the file or its codec can't be decoded here (caller falls back to seeking). */
  static async create(url: string, label = 'layer'): Promise<OfflineVideoFrames | null> {
    const startedAt = performance.now()
    const log = getActiveExportLog()
    const fallback = (reason: string, details?: Record<string, unknown>) => {
      log?.event('video:decoder', { layer: label, mode: 'seek-fallback', reason, ...details })
      return null
    }
    if (typeof VideoDecoder === 'undefined') return fallback('WebCodecs VideoDecoder unavailable')
    let input: Input | null = null
    try {
      const { ALL_FORMATS, BlobSource, CanvasSink, Input } = await import('mediabunny')
      const response = await fetch(url)
      if (!response.ok) return fallback('fetch failed', { status: response.status })
      const blob = await response.blob()
      input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS })
      const track = await input.getPrimaryVideoTrack()
      if (!track) {
        input.dispose()
        return fallback('no video track', { mimeType: blob.type })
      }
      const codec = await track.getCodecParameterString().catch(() => null)
      if (!(await track.canDecode())) {
        input.dispose()
        return fallback('codec not decodable', { codec, mimeType: blob.type })
      }
      const duration = await track.computeDuration()
      const width = Math.max(1, track.displayWidth)
      const height = Math.max(1, track.displayHeight)
      const sink = new CanvasSink(track, { alpha: true })
      const frames = new OfflineVideoFrames(input, sink, width, height, duration)
      const details = {
        codec,
        mimeType: blob.type,
        bytes: blob.size,
        width,
        height,
        durationSec: Number(duration.toFixed(3)),
        openMs: Math.round(performance.now() - startedAt),
      }
      log?.event('video:decoder', { layer: label, mode: 'webcodecs', ...details })
      frames.attachToExportLog(label, details)
      return frames
    } catch (e) {
      input?.dispose()
      return fallback('decoder setup threw', {
        error: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
      })
    }
  }

  private queue: Promise<void> = Promise.resolve()

  /** Show the frame on screen at `timeSec` (the last frame starting at or before it). */
  showFrameAt(timeSec: number): Promise<void> {
    // One decode position: requests run one at a time, in the order they were made.
    const run = this.queue.then(() => this.advanceTo(timeSec))
    this.queue = run.catch(() => {})
    return run
  }

  private async advanceTo(timeSec: number): Promise<void> {
    if (this.disposed) return
    const startedAt = performance.now()
    try {
      await this.advanceToInner(timeSec)
    } finally {
      const ms = performance.now() - startedAt
      this.stats.framesRequested++
      this.stats.waitMs += ms
      if (ms > this.stats.maxWaitMs) this.stats.maxWaitMs = ms
    }
  }

  private async advanceToInner(timeSec: number): Promise<void> {
    const currentTs = this.current?.timestamp ?? Number.NEGATIVE_INFINITY
    const needsRestart =
      !this.iterator ||
      timeSec < currentTs - TIMESTAMP_EPSILON ||
      timeSec > currentTs + RESTART_GAP_SEC
    if (needsRestart) await this.restart(timeSec)

    while (!this.disposed) {
      if (!this.next) {
        if (this.ended || !this.iterator) break
        const result = await this.iterator.next()
        if (result.done) {
          this.ended = true
          break
        }
        this.next = result.value
        this.stats.framesDecoded++
      }
      // Always accept the first frame, even if it starts just after the target.
      if (!this.current || this.next.timestamp <= timeSec + TIMESTAMP_EPSILON) {
        this.current = this.next
        this.next = null
        continue
      }
      break
    }

    if (this.disposed || !this.current || this.current === this.drawn) return
    this.outputCtx.clearRect(0, 0, this.width, this.height)
    this.outputCtx.drawImage(this.current.canvas, 0, 0, this.width, this.height)
    this.drawn = this.current
    this.stats.framesShown++
    this.texture.source.update()
  }

  private async restart(timeSec: number) {
    if (this.iterator) this.stats.restarts++
    await this.iterator?.return()
    this.iterator = this.sink.canvases(Math.max(0, timeSec))
    this.current = null
    this.next = null
    this.ended = false
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    void this.iterator?.return()
    this.iterator = null
    this.current = null
    this.next = null
    this.drawn = null
    this.input.dispose()
    this.texture.destroy(true)
  }
}
