import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  IMAGE_LAYER_ANIMATION_DEFAULTS,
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

export type { ImageFitMode } from '@/layers/shared/media'

export interface ImageLayer extends BaseLayer {
  type: 'image'
  imageUrl: string | null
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
}

export const IMAGE_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Image',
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
} as const

/** Slider ranges; `animate: true` makes a param animatable (see `ParamRange`). */
export const IMAGE_PARAM_RANGES = {
  filmGrain: { min: 0, max: 0.2, step: 0.001, animate: true },
  glitch: { min: 0, max: 0.01, step: 0.0001, animate: true },
} as const

export const IMAGE_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'opacity',
]

export const IMAGE_LAYER_LABEL = 'Image'

export function createImageLayer(partial?: Partial<ImageLayer>): ImageLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? IMAGE_LAYER_DEFAULTS.name),
    type: 'image',
    visible: partial?.visible ?? IMAGE_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? IMAGE_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? IMAGE_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    imageUrl: partial?.imageUrl ?? null,
    fit: resolveImageFit(partial),
    scale: partial?.scale ?? IMAGE_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? IMAGE_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? IMAGE_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? IMAGE_LAYER_DEFAULTS.rotation,
    flipH: partial?.flipH ?? IMAGE_LAYER_DEFAULTS.flipH,
    flipV: partial?.flipV ?? IMAGE_LAYER_DEFAULTS.flipV,
    tint: partial?.tint ?? IMAGE_LAYER_DEFAULTS.tint,
    filmGrain: normalizeFilmGrain(partial?.filmGrain, IMAGE_LAYER_DEFAULTS.filmGrain),
    glitch: Math.min(0.01, Math.max(0, partial?.glitch ?? IMAGE_LAYER_DEFAULTS.glitch)),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [...IMAGE_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...IMAGE_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...IMAGE_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...IMAGE_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  }
}

export function resetImageToFactory(layer: ImageLayer): ImageLayer {
  return createImageLayer({
    id: layer.id,
    name: layer.name,
    imageUrl: layer.imageUrl,
    paramModulations: undefined,
    audioAnimation: {
      scale: [...IMAGE_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...IMAGE_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...IMAGE_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...IMAGE_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  })
}

export function imageLayerFit(layer: ImageLayer): ImageFitMode {
  if (layer.fit) return layer.fit
  const legacy = layer as ImageLayer & { fullScreen?: boolean }
  return legacy.fullScreen ? 'cover' : 'contain'
}

export function isImageAtFactoryDefaults(layer: ImageLayer): boolean {
  return (
    layer.visible === IMAGE_LAYER_DEFAULTS.visible
    && layer.opacity === IMAGE_LAYER_DEFAULTS.opacity
    && layer.locked === IMAGE_LAYER_DEFAULTS.locked
    && imageLayerFit(layer) === IMAGE_LAYER_DEFAULTS.fit
    && layer.scale === IMAGE_LAYER_DEFAULTS.scale
    && layer.offsetX === IMAGE_LAYER_DEFAULTS.offsetX
    && layer.offsetY === IMAGE_LAYER_DEFAULTS.offsetY
    && layer.rotation === IMAGE_LAYER_DEFAULTS.rotation
    && layer.flipH === IMAGE_LAYER_DEFAULTS.flipH
    && layer.flipV === IMAGE_LAYER_DEFAULTS.flipV
    && layer.tint === IMAGE_LAYER_DEFAULTS.tint
    && layer.filmGrain === IMAGE_LAYER_DEFAULTS.filmGrain
    && layer.glitch === IMAGE_LAYER_DEFAULTS.glitch
  )
}

export function imageLayersMatch(a: ImageLayer, b: ImageLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && imageLayerFit(a) === imageLayerFit(b)
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && a.flipH === b.flipH
    && a.flipV === b.flipV
    && a.tint === b.tint
    && a.filmGrain === b.filmGrain
    && a.glitch === b.glitch
  )
}