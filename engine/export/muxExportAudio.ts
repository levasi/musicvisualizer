import type { AudioCodec } from 'mediabunny'

/**
 * Adding the soundtrack after the render instead of during it.
 *
 * Remotion's <Audio> extracts each frame's slice of audio asynchronously, and the web renderer
 * only re-checks readiness on the next animation frame, so every video frame waited about one
 * display refresh for its audio. Rendering muted and muxing the (already decoded) song in a
 * single pass afterwards removes that wait: the video packets are copied as-is, and only the
 * audio is encoded.
 */

export type MuxContainer = 'mp4' | 'webm'

const AUDIO_CODEC: Record<MuxContainer, AudioCodec> = {
  mp4: 'aac',
  webm: 'opus',
}

/** Audio is fed to the encoder in chunks of this many seconds. */
const AUDIO_CHUNK_SEC = 1

/**
 * Whether the audio for this container can be encoded here. AAC falls back to the WASM
 * encoder Remotion also uses when the browser has no native one.
 */
export async function canMuxExportAudio(container: MuxContainer): Promise<boolean> {
  try {
    const { canEncodeAudio } = await import('mediabunny')
    const codec = AUDIO_CODEC[container]
    if (await canEncodeAudio(codec)) return true
    if (codec !== 'aac') return false
    const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
    registerAacEncoder()
    return await canEncodeAudio(codec)
  } catch {
    return false
  }
}

export interface MuxExportAudioOptions {
  /** The muted render from the web renderer. */
  videoBlob: Blob
  /** The decoded song; the slice from startSec to endSec becomes the soundtrack. */
  audioBuffer: AudioBuffer
  startSec: number
  endSec: number
  container: MuxContainer
  signal?: AbortSignal
}

export interface MuxExportAudioResult {
  blob: Blob
  audioCodec: AudioCodec
  videoPackets: number
  audioSeconds: number
}

function throwIfAborted(signal: AbortSignal | undefined) {
  if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError')
}

/** Copy the rendered video's packets and encode the trimmed song into one file. */
export async function muxExportAudio(options: MuxExportAudioOptions): Promise<MuxExportAudioResult> {
  const { videoBlob, audioBuffer, startSec, endSec, container, signal } = options
  const {
    ALL_FORMATS,
    AudioSample,
    AudioSampleSource,
    BlobSource,
    BufferTarget,
    EncodedPacketSink,
    EncodedVideoPacketSource,
    Input,
    Mp4OutputFormat,
    Output,
    QUALITY_MEDIUM,
    WebMOutputFormat,
  } = await import('mediabunny')

  const input = new Input({ source: new BlobSource(videoBlob), formats: ALL_FORMATS })
  try {
    const videoTrack = await input.getPrimaryVideoTrack()
    if (!videoTrack) throw new Error('The rendered video has no video track.')
    const videoCodec = videoTrack.codec
    const decoderConfig = await videoTrack.getDecoderConfig()
    if (!videoCodec || !decoderConfig) {
      throw new Error('Could not read the rendered video codec.')
    }

    const target = new BufferTarget()
    const output = new Output({
      format:
        container === 'mp4'
          ? new Mp4OutputFormat({ fastStart: 'in-memory' })
          : new WebMOutputFormat(),
      target,
    })
    const videoSource = new EncodedVideoPacketSource(videoCodec)
    output.addVideoTrack(videoSource, { rotation: videoTrack.rotation })
    const audioCodec = AUDIO_CODEC[container]
    const audioSource = new AudioSampleSource({ codec: audioCodec, bitrate: QUALITY_MEDIUM })
    output.addAudioTrack(audioSource)
    await output.start()

    let videoPackets = 0
    const copyVideo = async () => {
      const sink = new EncodedPacketSink(videoTrack)
      for await (const packet of sink.packets()) {
        throwIfAborted(signal)
        await videoSource.add(packet, videoPackets === 0 ? { decoderConfig } : undefined)
        videoPackets++
      }
      videoSource.close()
    }

    const sampleRate = audioBuffer.sampleRate
    const channels = Math.min(2, audioBuffer.numberOfChannels)
    const channelData = Array.from({ length: channels }, (_, i) => audioBuffer.getChannelData(i))
    const startFrame = Math.max(0, Math.round(startSec * sampleRate))
    const endFrame = Math.min(audioBuffer.length, Math.round(endSec * sampleRate))
    const chunkFrames = Math.max(1, Math.round(AUDIO_CHUNK_SEC * sampleRate))

    const encodeAudio = async () => {
      for (let frame = startFrame; frame < endFrame; frame += chunkFrames) {
        throwIfAborted(signal)
        const frames = Math.min(chunkFrames, endFrame - frame)
        // f32-planar: each channel's samples one after another.
        const data = new Float32Array(frames * channels)
        for (let c = 0; c < channels; c++) {
          data.set(channelData[c]!.subarray(frame, frame + frames), c * frames)
        }
        const sample = new AudioSample({
          data,
          format: 'f32-planar',
          numberOfChannels: channels,
          sampleRate,
          timestamp: (frame - startFrame) / sampleRate,
        })
        try {
          await audioSource.add(sample)
        } finally {
          sample.close()
        }
      }
      audioSource.close()
    }

    try {
      // Run together so the muxer can interleave the tracks under its own backpressure.
      await Promise.all([copyVideo(), encodeAudio()])
      await output.finalize()
    } catch (e) {
      await output.cancel().catch(() => {})
      throw e
    }

    const buffer = target.buffer
    if (!buffer) throw new Error('Muxing produced no output.')
    return {
      blob: new Blob([buffer], { type: container === 'mp4' ? 'video/mp4' : 'video/webm' }),
      audioCodec,
      videoPackets,
      audioSeconds: Math.max(0, endFrame - startFrame) / sampleRate,
    }
  } finally {
    input.dispose()
  }
}
