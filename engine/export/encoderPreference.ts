import type {
  WebRendererContainer,
  WebRendererHardwareAcceleration,
} from '@remotion/web-renderer'

/**
 * Representative WebCodecs codec strings for the web renderer's default codec per container
 * (mp4 → H.264, webm → VP8). H.264 High @ level 5.1 covers every export size up to 4K, so a
 * hardware encoder that accepts it also accepts the lower level the renderer may ask for.
 */
const PROBE_CODEC: Partial<Record<WebRendererContainer, string>> = {
  mp4: 'avc1.640033',
  webm: 'vp8',
}

/**
 * Ask for the hardware video encoder only when the browser reports one for this export, so
 * machines without it keep the software encoder instead of failing to configure.
 */
export async function resolveExportHardwareAcceleration(params: {
  container: WebRendererContainer
  width: number
  height: number
  fps: number
}): Promise<WebRendererHardwareAcceleration> {
  const codec = PROBE_CODEC[params.container]
  if (!codec || typeof VideoEncoder === 'undefined') return 'no-preference'
  try {
    const { supported } = await VideoEncoder.isConfigSupported({
      codec,
      width: params.width,
      height: params.height,
      framerate: params.fps,
      hardwareAcceleration: 'prefer-hardware',
    })
    return supported ? 'prefer-hardware' : 'no-preference'
  } catch {
    return 'no-preference'
  }
}
