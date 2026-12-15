import type { BpmDetectResponse } from '../../workers/bpmDetect.worker'

const WASM_URL = '/essentia/essentia-wasm.web.wasm'
/** RhythmExtractor2013 expects 44.1 kHz audio. */
const SAMPLE_RATE = 44100
/** Analyze this much from the middle of the song: enough for a stable tempo, ~1–2 s of work. */
const WINDOW_SEC = 30
/** Essentia's multifeature confidence: below 1 is "very low" — leave BPM on auto instead. */
const MIN_CONFIDENCE = 1
/** The BPM field's maximum. */
const MAX_BPM = 200

/** Give up if the worker never answers, so the (locked) audio panel can't stay stuck. */
const TIMEOUT_MS = 60_000

export type BpmDetection = { bpm: number } | { error: string }

/** Tempo of an audio file in whole BPM, or a message saying why it couldn't be detected. */
export async function detectBpm(file: Blob): Promise<BpmDetection> {
  let decoded: AudioBuffer
  try {
    // An offline context decodes (and resamples) without needing a user gesture.
    decoded = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(
      await file.arrayBuffer(),
    )
  } catch {
    return { error: "Couldn't read this file to detect its BPM. Enter the BPM manually." }
  }

  const result = await runBpmWorker(middleWindowMono(decoded, WINDOW_SEC))
  if ('error' in result) {
    return { error: 'BPM detection failed. Enter the BPM manually.' }
  }
  if (!(result.bpm > 0) || result.confidence < MIN_CONFIDENCE) {
    return { error: "Couldn't find a steady beat in this song. Enter the BPM manually." }
  }

  // Fast detections are usually double-time; fold them into the field's range.
  const bpm = result.bpm > MAX_BPM ? result.bpm / 2 : result.bpm
  return { bpm: Math.round(bpm) }
}

function middleWindowMono(buffer: AudioBuffer, seconds: number): Float32Array {
  const length = Math.min(buffer.length, Math.round(seconds * buffer.sampleRate))
  const start = Math.floor((buffer.length - length) / 2)
  const out = new Float32Array(length)
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) out[i]! += data[start + i]! / buffer.numberOfChannels
  }
  return out
}

function runBpmWorker(samples: Float32Array): Promise<BpmDetectResponse> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('../../workers/bpmDetect.worker.ts', import.meta.url), {
      type: 'module',
    })
    const timeoutId = setTimeout(() => finish({ error: 'BPM detection timed out' }), TIMEOUT_MS)
    const finish = (response: BpmDetectResponse) => {
      clearTimeout(timeoutId)
      worker.terminate()
      resolve(response)
    }
    worker.onmessage = (event: MessageEvent<BpmDetectResponse>) => finish(event.data)
    worker.onerror = (event) => finish({ error: event.message || 'BPM detection failed' })
    worker.postMessage({ samples, wasmUrl: WASM_URL }, [samples.buffer])
  })
}
