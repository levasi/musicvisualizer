import { Texture, VideoSource } from 'pixi.js'

export interface PixiVideoSource {
  texture: Texture
  width: number
  height: number
  video: HTMLVideoElement
  /** Always null — video textures are owned by the compositor entry. */
  assetKey: null
}

function waitForVideoReady(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    const onReady = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('Failed to load video'))
    }
    const cleanup = () => {
      video.removeEventListener('loadeddata', onReady)
      video.removeEventListener('error', onError)
    }
    video.addEventListener('loadeddata', onReady)
    video.addEventListener('error', onError)
  })
}

/** Load a video URL into a Pixi texture (blob: and http(s) supported). */
export async function loadPixiVideoSource(
  url: string,
  options?: { muted?: boolean; loop?: boolean },
): Promise<PixiVideoSource> {
  const video = document.createElement('video')
  video.muted = options?.muted ?? true
  video.defaultMuted = options?.muted ?? true
  video.loop = options?.loop ?? true
  video.playsInline = true
  video.preload = 'auto'
  video.crossOrigin = 'anonymous'
  video.src = url
  video.load()

  await waitForVideoReady(video)

  const source = new VideoSource({
    resource: video,
    autoPlay: false,
    autoLoad: true,
    updateFPS: 0,
    muted: options?.muted ?? true,
    loop: options?.loop ?? true,
    playsinline: true,
  })
  await source.load()

  const texture = new Texture({ source })
  return {
    texture,
    width: Math.max(1, video.videoWidth || source.width || 1),
    height: Math.max(1, video.videoHeight || source.height || 1),
    video,
    assetKey: null,
  }
}
