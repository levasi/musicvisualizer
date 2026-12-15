import type {
  EssentiaStatus,
  EssentiaWorkerInMessage,
  EssentiaWorkerOutMessage,
  MirMappedSignals,
} from '@/types/audioMir'
import { mapMirToSignals } from '@/features/audio/mirFeatureMap'

const WASM_URL = '/essentia/essentia-wasm.web.wasm'

type MutableRef<T> = { value: T }

export class EssentiaClient {
  private worker: Worker | null = null
  readonly status: MutableRef<EssentiaStatus> = { value: 'off' }
  readonly mapped: MutableRef<MirMappedSignals | null> = { value: null }
  private lastPush = 0
  private enabled = false
  private analysisHz = 10
  private floatScratch = new Float32Array(2048)

  setEnabled(on: boolean) {
    this.enabled = on
    if (!on) {
      this.disposeWorker()
      this.status.value = 'off'
      this.mapped.value = null
      return
    }
    // The worker + WASM start on `start()`, once audio is actually playing — not at mount.
  }

  /** Spin up the analysis worker if enabled; cheap to call every frame. */
  start() {
    if (this.enabled) this.ensureWorker()
  }

  setAnalysisRateHz(hz: number) {
    this.analysisHz = Math.max(4, Math.min(20, hz))
  }

  /** Confidence 0–1 for fusion weight from worker readiness + beat confidence. */
  fusionWeight(): number {
    if (!this.enabled || this.status.value !== 'ready') return 0
    const beat = this.mapped.value?.beat ?? 0
    return Math.min(0.85, 0.45 + beat * 0.25)
  }

  pushSamples(
    getSamples: () => Float32Array | null,
    sampleRate: number,
    songTime: number,
  ) {
    if (!this.enabled || this.status.value !== 'ready' || !this.worker) return

    const interval = 1000 / this.analysisHz
    const now = performance.now()
    if (now - this.lastPush < interval) return
    this.lastPush = now

    const src = getSamples()
    if (!src?.length) return

    const len = Math.min(src.length, this.floatScratch.length)
    this.floatScratch.set(src.subarray(0, len))
    const chunk = this.floatScratch.slice(0, len)

    this.worker.postMessage(
      {
        type: 'analyze',
        samples: chunk,
        sampleRate,
        songTime,
      } satisfies EssentiaWorkerInMessage,
      [chunk.buffer],
    )
    this.floatScratch = new Float32Array(2048)
  }

  private ensureWorker() {
    if (typeof window === 'undefined') return
    if (this.worker) return

    this.status.value = 'loading'
    try {
      const worker = new Worker(
        new URL('../../workers/essentiaAnalyzer.worker.ts', import.meta.url),
        { type: 'module' },
      )
      worker.onmessage = (ev: MessageEvent<EssentiaWorkerOutMessage>) => {
        const msg = ev.data
        if (msg.type === 'ready') {
          this.status.value = 'ready'
        } else if (msg.type === 'features' && msg.features) {
          this.mapped.value = mapMirToSignals(msg.features)
        } else if (msg.type === 'error') {
          console.warn('[essentia]', msg.message)
          this.status.value = 'error'
          this.enabled = false
        }
      }
      worker.onerror = (e) => {
        console.warn('[essentia] worker error', e)
        this.status.value = 'error'
      }
      worker.postMessage({ type: 'init', wasmUrl: WASM_URL } satisfies EssentiaWorkerInMessage)
      this.worker = worker
    } catch (e) {
      console.warn('[essentia] failed to start worker', e)
      this.status.value = 'error'
    }
  }

  private disposeWorker() {
    this.worker?.postMessage({ type: 'dispose' } satisfies EssentiaWorkerInMessage)
    this.worker?.terminate()
    this.worker = null
  }

  dispose() {
    this.disposeWorker()
    this.mapped.value = null
    this.status.value = 'off'
  }
}
