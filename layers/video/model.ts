import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  VIDEO_LAYER_ANIMATION_DEFAULTS,
  clampLayerName,
  EMPTY_LAYER_AUDIO_ANIMATION,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'
import {
  normalizeFilmGrain,
  resolveImageFit,
  type ImageFitMode,
} from '@/layers/shared/media'

export interface VideoLayer extends BaseLayer {
  type: 'video'
  videoUrl: string | null
  fit: ImageFitMode
  scale: number
  offsetX: number
  offsetY: number
  rotation: number
  flipH: boolean
  flipV: boolean
  tint: string
  filmGrain: number
  glitch: number
  muted: boolean
  loop: boolean
  syncToAudio: boolean
}

export const VIDEO_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Video',
  visible: true,
  opacity: 1,
  fit: 'contain' as ImageFitMode,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  tint: '#ffffff',
  filmGrain: 0,
  glitch: 0,
  muted: true,
  loop: true,
  syncToAudio: true,
} as const

export const VIDEO_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'opacity',
]

export const VIDEO_LAYER_LABEL = 'Video'

export function createVideoLayer(partial?: Partial<VideoLayer>): VideoLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? VIDEO_LAYER_DEFAULTS.name),
    type: 'video',
    visible: partial?.visible ?? VIDEO_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? VIDEO_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? VIDEO_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    videoUrl: partial?.videoUrl ?? null,
    fit: resolveImageFit(partial),
    scale: partial?.scale ?? VIDEO_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? VIDEO_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? VIDEO_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? VIDEO_LAYER_DEFAULTS.rotation,
    flipH: partial?.flipH ?? VIDEO_LAYER_DEFAULTS.flipH,
    flipV: partial?.flipV ?? VIDEO_LAYER_DEFAULTS.flipV,
    tint: partial?.tint ?? VIDEO_LAYER_DEFAULTS.tint,
    filmGrain: normalizeFilmGrain(partial?.filmGrain, VIDEO_LAYER_DEFAULTS.filmGrain),
    glitch: Math.min(0.01, Math.max(0, partial?.glitch ?? VIDEO_LAYER_DEFAULTS.glitch)),
    muted: partial?.muted ?? VIDEO_LAYER_DEFAULTS.muted,
    loop: partial?.loop ?? VIDEO_LAYER_DEFAULTS.loop,
    syncToAudio: partial?.syncToAudio ?? VIDEO_LAYER_DEFAULTS.syncToAudio,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [...VIDEO_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...VIDEO_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...VIDEO_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...VIDEO_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  }
}

export function resetVideoToFactory(layer: VideoLayer): VideoLayer {
  return createVideoLayer({
    id: layer.id,
    name: layer.name,
    videoUrl: layer.videoUrl,
    paramModulations: undefined,
    audioAnimation: {
      scale: [...VIDEO_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...VIDEO_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...VIDEO_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...VIDEO_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  })
}

export function videoLayerFit(layer: VideoLayer): ImageFitMode {
  if (layer.fit) return layer.fit
  return 'contain'
}

export function isVideoAtFactoryDefaults(layer: VideoLayer): boolean {
  return (
    layer.visible === VIDEO_LAYER_DEFAULTS.visible
    && layer.opacity === VIDEO_LAYER_DEFAULTS.opacity
    && layer.locked === VIDEO_LAYER_DEFAULTS.locked
    && videoLayerFit(layer) === VIDEO_LAYER_DEFAULTS.fit
    && layer.scale === VIDEO_LAYER_DEFAULTS.scale
    && layer.offsetX === VIDEO_LAYER_DEFAULTS.offsetX
    && layer.offsetY === VIDEO_LAYER_DEFAULTS.offsetY
    && layer.rotation === VIDEO_LAYER_DEFAULTS.rotation
    && layer.flipH === VIDEO_LAYER_DEFAULTS.flipH
    && layer.flipV === VIDEO_LAYER_DEFAULTS.flipV
    && layer.tint === VIDEO_LAYER_DEFAULTS.tint
    && layer.filmGrain === VIDEO_LAYER_DEFAULTS.filmGrain
    && layer.glitch === VIDEO_LAYER_DEFAULTS.glitch
    && layer.muted === VIDEO_LAYER_DEFAULTS.muted
    && layer.loop === VIDEO_LAYER_DEFAULTS.loop
    && layer.syncToAudio === VIDEO_LAYER_DEFAULTS.syncToAudio
  )
}

export function videoLayersMatch(a: VideoLayer, b: VideoLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && videoLayerFit(a) === videoLayerFit(b)
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && a.flipH === b.flipH
    && a.flipV === b.flipV
    && a.tint === b.tint
    && a.filmGrain === b.filmGrain
    && a.glitch === b.glitch
    && a.muted === b.muted
    && a.loop === b.loop
    && a.syncToAudio === b.syncToAudio
  )
}