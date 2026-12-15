import type { Container, FederatedPointerEvent } from 'pixi.js'
import type { VisualizerLayer } from '@/types/layers'
import type { AudioReactiveState } from '@/types/visualizer'
import type { LayerType } from '@/layers/shared/base'

/** What live/bake audio a layer type consumes. */
export type LayerAudioNeed = 'fft' | 'waveform' | 'stereo' | 'reactive'

export type LayerRenderMode = 'sprite' | 'custom'

export type LayerCatalogCategory =
  | 'media'
  | 'shapes'
  | 'text'
  | '3d'
  | 'spectrum'
  | 'effects'

export interface LayerCatalogMeta {
  category: LayerCatalogCategory
  description: string
  keywords: string[]
  /** Lucide icon key resolved in AddLayerDialog */
  icon: string
  appButton: string
  /** Default name for new layers ("Bars 3"); omit when the layer is added through a picker. */
  namePrefix?: string
}

export interface LayerRenderSize {
  width: number
  height: number
}

export interface LayerAudioBus {
  frequencyData: Uint8Array | null
  waveformData: Uint8Array | null
  waveformDataL: Uint8Array | null
  waveformDataR: Uint8Array | null
  analysis: AudioReactiveState | null
  sensitivity: number
  sampleRate: number
  fftSize: number
}

export interface LayerTransformOverrides {
  scale: number
  scaleX?: number
  scaleY?: number
  offsetX: number
  offsetY: number
  rotation: number
  opacity: number
  zIndex: number
  /** Audio / timeline `intensity` modulation delta (custom layers that opt in). */
  intensityAdd?: number
}

export interface LayerRenderContext {
  layer: VisualizerLayer
  size: LayerRenderSize
  elapsed: number
  /** Frame delta seconds (custom renderers that animate over time). */
  dt: number
  transform: LayerTransformOverrides
  audio: LayerAudioBus
  /** Full settings bag for renderers that still read global knobs (e.g. circular bars). */
  settings: unknown
}

export interface LayerBoundsRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Custom (non-sprite) layer draw contract used by PixiLayerCompositor.
 * Sprite layers keep the shared sprite path (`renderMode: 'sprite'`).
 */
export interface LayerRenderer {
  update(ctx: LayerRenderContext): void
  dispose(): void
  getContainer(): Container
  getBoundsRect(): LayerBoundsRect
  containsTarget(node: Container | null): boolean
  setPointerDownHandler(
    handler: ((event: FederatedPointerEvent) => void) | null,
  ): void
  /** Optional: cassette (and similar) label drag commits. */
  setLabelTransformHandler?(
    handler: ((patch: Record<string, number>) => void) | null,
  ): void
  /** Optional: request a paint after async work (e.g. cassette style bake). */
  setInvalidateHandler?(handler: (() => void) | null): void
  /** Optional: settles once async setup (e.g. a lazily loaded chunk) is done; export waits on it. */
  whenReady?(): Promise<void>
}

export type LayerRendererFactory = (root: Container) => LayerRenderer

export function collectProjectAudioNeeds(
  layers: ReadonlyArray<{ type: string; visible?: boolean }>,
  resolveNeeds: (type: LayerType) => readonly LayerAudioNeed[] | undefined,
): Set<LayerAudioNeed> {
  const needs = new Set<LayerAudioNeed>()
  for (const layer of layers) {
    if (layer.visible === false) continue
    const entry = resolveNeeds(layer.type as LayerType)
    if (!entry) continue
    for (const need of entry) needs.add(need)
  }
  return needs
}

export function projectNeedsStereo(
  layers: ReadonlyArray<{ type: string; visible?: boolean }>,
  resolveNeeds: (type: LayerType) => readonly LayerAudioNeed[] | undefined,
): boolean {
  return collectProjectAudioNeeds(layers, resolveNeeds).has('stereo')
}

export function projectNeedsReactive(
  layers: ReadonlyArray<{ type: string; visible?: boolean }>,
  resolveNeeds: (type: LayerType) => readonly LayerAudioNeed[] | undefined,
): boolean {
  return collectProjectAudioNeeds(layers, resolveNeeds).has('reactive')
}
