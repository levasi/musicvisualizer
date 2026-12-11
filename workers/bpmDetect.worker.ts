/// <reference lib="webworker" />
// One-shot tempo detection for uploaded songs, separate from the live MIR worker.
import Essentia from 'essentia.js/dist/essentia.js-core.es.js'

export interface BpmDetectRequest {
  samples: Float32Array
  wasmUrl: string
}

export type BpmDetectResponse = { bpm: number; confidence: number } | { error: string }

let essentiaLoad: Promise<Essentia> | null = null

function loadEssentia(wasmUrl: string): Promise<Essentia> {
  // essentia-wasm.web.js assumes it runs in a page and reads `document.currentScript` to find
  // itself; workers have no `document`. We pass `locateFile`, so an empty stand-in is enough.
  const scope = self as unknown as { document?: unknown }
  scope.document ??= { currentScript: null }

  essentiaLoad ??= import('essentia.js/dist/essentia-wasm.web.js').then(async (mod) => {
    const wasm = await mod.default({ locateFile: () => wasmUrl })
    return new Essentia(wasm)
  })
  return essentiaLoad
}

self.onmessage = async (ev: MessageEvent<BpmDetectRequest>) => {
  try {
    const api = await loadEssentia(ev.data.wasmUrl)
    const signal = api.arrayToVector(ev.data.samples)
    // Expects mono audio at 44.1 kHz.
    const rhythm = api.RhythmExtractor2013(signal, 208, 'multifeature', 40)
    for (const vector of [signal, rhythm.ticks, rhythm.estimates, rhythm.bpmIntervals]) {
      try {
        api.delete(vector)
      } catch {
        // already freed
      }
    }
    self.postMessage({ bpm: rhythm.bpm, confidence: rhythm.confidence } satisfies BpmDetectResponse)
  } catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : String(err) } satisfies BpmDetectResponse)
  }
}
