import type { FederatedPointerEvent, Sprite, Texture } from 'pixi.js'
import type { EngineSize } from '~/engine/types'
import type { AudioReactiveState, VisualizerSettings } from '~/types/visualizer'
import type { ImageLayerFilterBundle } from '~/engine/pixi/imageLayerFilters'
import type { OfflineVideoFrames } from '~/engine/pixi/offlineVideoFrames'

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
  /** Transparent texture margin (px, each side) around the content, e.g. a color layer's blur room. */
  contentPad?: number
  video?: HTMLVideoElement | null
  /** Offline export only: sequentially decoded frames for a video layer (null when unsupported). */
  offlineFrames?: Promise<OfflineVideoFrames | null>
  imageFilters?: ImageLayerFilterBundle
  pointerDownHandler?: (event: FederatedPointerEvent) => void
}
