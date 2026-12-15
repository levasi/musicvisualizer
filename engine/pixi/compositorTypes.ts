import type { FederatedPointerEvent, Sprite, Texture } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import type { AudioReactiveState, VisualizerSettings } from '~/types/visualizer'
import type { ImageLayerFilterBundle } from '~/engine/pixi/imageLayerFilters'

export interface PixiCompositorContext {
  settings: VisualizerSettings
  audio: AudioReactiveState
  size: EngineSize
  elapsed: number
}

export interface LayerSpriteEntry {
  sprite: Sprite
  layerId: string
  kind: 'image' | 'video' | 'text' | 'timer' | 'color' | 'shape'
  contentKey: string | null
  texture: Texture | null
  assetKey: string | null
  sourceWidth: number
  sourceHeight: number
  fitWidth: number
  fitHeight: number
  video?: HTMLVideoElement | null
  imageFilters?: ImageLayerFilterBundle
  pointerDownHandler?: (event: FederatedPointerEvent) => void
}
