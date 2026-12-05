import { Container, Rectangle, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js'
import type { CircularBarsLayer, ColorLayer, ImageLayer, Object3DLayer, SnowLayer, ShaderLayer, ShapeLayer, StereoTraceLayer, Text3DLayer, TextLayer, TimerLayer, TextLikeLayer, VideoLayer, VisualizerLayer, WaveformLayer } from '~/types/layers'
import { imageLayerFit, normalizeCircularBarsStyle, textLayerContentKey, timerLayerContentKey, videoLayerFit } from '~/types/layers'
import type { Object3DTemplate } from '~/types/object3dTemplate'
import type { ShaderPreset } from '~/types/shaderPreset'
import type { EngineSize } from '~/engine/types'
import type { AudioReactiveState, CircularSpectrumSettings, VisualizerSettings } from '~/types/visualizer'
import { DEFAULT_CIRCULAR_SPECTRUM } from '~/types/visualizer'
import { clampSpectrumBandPass } from '~/utils/frequencySpectrum'
import { createTextLayerCanvas } from '~/utils/createTextLayerCanvas'
import { colorLayerContentKey, createColorLayerCanvas } from '~/utils/createColorLayerCanvas'
import { shapeLayerContentKey, createShapeLayerCanvas } from '~/utils/createShapeLayerCanvas'
import {
  computeContainPlaneSize,
  computeCoverPlaneSize,
} from '~/utils/imageLayerFit'
import { computeTextPlaneSize, referenceViewportHeight } from '~/utils/textLayerFit'
import { formatTrackTime } from '~/utils/formatTrackTime'
import { loadPixiImageSource } from '~/utils/loadPixiImageSource'
import { loadPixiVideoSource } from '~/utils/loadPixiVideoSource'
import { computeLayerModulationDeltas } from '~/utils/layerParamModulation'
import { resolveSelectedLayerIds } from '~/utils/layerSelection'
import { resolveShaderUniformValues } from '~/utils/shaderUniformModulation'
import { hexToPixiTint } from '~/utils/pixiColor'
import { SpectrumBandHitTrackerStore, type SpectrumDriveSnapshot } from '~/utils/spectrumBandHits'
import {
  PixiTextLayerTransform,
  unionSelectionBounds,
  type LayerTransformPatch,
  type SelectableLayerTransform,
  type SelectionBounds,
} from '~/engine/pixi/PixiTextLayerTransform'
import { PixiCircularSpectrum } from '~/engine/pixi/PixiCircularSpectrum'
import { PixiObject3DRenderer } from '@/layers/object3d/Renderer'
import { PixiShaderLayerRenderer } from '@/layers/shader/Renderer'
import { PixiWaveformRenderer } from '@/layers/waveform/Renderer'
import { PixiStereoTraceRenderer } from '@/layers/stereoTrace/Renderer'
import { PixiSnowRenderer } from '@/layers/snow/Renderer'
import { clampSnowParam } from '@/layers/snow/model'
import { asObject3DLayer, isObject3DLike, pixelView } from '~/engine/pixi/pixiLayerHelpers'
import {
  createImageLayerFilterBundle,
  destroyImageLayerFilterBundle,
  syncImageLayerSpriteFilters,
  type ImageLayerFilterBundle,
} from '~/engine/pixi/imageLayerFilters'

export interface PixiCompositorContext {
  settings: VisualizerSettings
  audio: AudioReactiveState
  size: EngineSize
  elapsed: number
}

interface LayerSpriteEntry {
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

/**
 * Composites user-defined image + text layers with PixiJS (2D editor preview).
 */
export class PixiLayerCompositor {
  private readonly root: Container
  private readonly textTransform: PixiTextLayerTransform
  private layerSprites = new Map<string, LayerSpriteEntry>()
  private layerStructureSignature = ''
  private viewportKey = ''
  private lastCtx: PixiCompositorContext | null = null
  private spectrum: SpectrumDriveSnapshot | null = null
  private waveformData: Uint8Array | null = null
  private waveformDataL: Uint8Array | null = null
  private waveformDataR: Uint8Array | null = null
  private readonly bandHitStore = new SpectrumBandHitTrackerStore()
  private readonly legacyCircularSpectrum: PixiCircularSpectrum
  private readonly circularBarsLayers = new Map<string, PixiCircularSpectrum>()
  private readonly waveformLayers = new Map<string, PixiWaveformRenderer>()
  private readonly stereoTraceLayers = new Map<string, PixiStereoTraceRenderer>()
  private readonly snowLayers = new Map<string, PixiSnowRenderer>()
  private readonly object3dLayers = new Map<string, PixiObject3DRenderer>()
  private readonly shaderLayers = new Map<string, PixiShaderLayerRenderer>()
  private shaderPresets = new Map<string, ShaderPreset>()
  private object3dTemplates = new Map<string, Object3DTemplate>()
  private layerSelectionEnabled = false
  private onLayerSelect?: (layerId: string | null, options?: { additive?: boolean }) => void
  private disposed = false
  private lastAudioTime = 0
  private audioSeemsPlaying = false
  /** In-flight image/video texture loads keyed by layer id. */
  private readonly pendingLoads = new Map<string, Promise<void>>()

  constructor(
    root: Container,
    private readonly onInvalidate?: () => void,
  ) {
    this.root = root
    this.root.sortableChildren = true
    this.legacyCircularSpectrum = new PixiCircularSpectrum(this.root)
    this.textTransform = new PixiTextLayerTransform(root, () => this.onInvalidate?.())
    this.textTransform.configureResolvers({
      getSelectedLayerId: () => this.lastCtx?.settings.selectedLayerId ?? null,
      getSelectedLayerIds: () =>
        this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : [],
      getSelectionCenter: (layerId) => {
        const entry = this.layerSprites.get(layerId)
        if (entry && this.lastCtx) {
          // Use the sprite's true center (anchor is 0.5) rather than the
          // viewport-clamped selection bounds, which can be off-center for
          // cover-fit images that overflow the canvas asymmetrically. Using
          // the clamped bounds here made the drag grab-offset anchor to the
          // wrong point, causing the layer to jump on the first drag move.
          return {
            x: entry.sprite.x,
            y: entry.sprite.y,
          }
        }
        const renderer = this.circularBarsLayers.get(layerId)
        if (renderer) {
          const bounds = renderer.getBoundsRect()
          return {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
          }
        }
        const waveform = this.waveformLayers.get(layerId)
        if (waveform) {
          const bounds = waveform.getBoundsRect()
          return {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
          }
        }
        const stereoTrace = this.stereoTraceLayers.get(layerId)
        if (stereoTrace) {
          const bounds = stereoTrace.getBoundsRect()
          return {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
          }
        }
        const snowLayer = this.snowLayers.get(layerId)
        if (snowLayer) {
          const bounds = snowLayer.getBoundsRect()
          return {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
          }
        }
        const text3d = this.object3dLayers.get(layerId)
        if (text3d) {
          const bounds = text3d.getBoundsRect()
          return {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
          }
        }
        const shader = this.shaderLayers.get(layerId)
        if (shader) {
          const bounds = shader.getBoundsRect()
          return {
            x: bounds.x + bounds.width / 2,
            y: bounds.y + bounds.height / 2,
          }
        }
        return null
      },
      getSelectionBounds: (layerId) => this.getLayerSelectionBounds(layerId),
      getLayer: (layerId) => this.getSelectableLayerTransform(layerId),
      getViewport: () => this.lastCtx?.size ?? { width: 1, height: 1 },
    })
  }

  setLayerSnapEnabled(enabled: boolean) {
    this.textTransform.setSnapEnabled(enabled)
  }

  isDragging() {
    return this.textTransform.isDragging()
  }

  setShaderPresets(presets: ShaderPreset[]) {
    this.shaderPresets = new Map(presets.map((preset) => [preset.id, preset]))
  }

  setObject3DTemplates(templates: Object3DTemplate[]) {
    this.object3dTemplates = new Map(templates.map((template) => [template.id, template]))
  }

  private getLayerSelectionBounds(layerId: string): SelectionBounds | null {
    const ctx = this.lastCtx
    if (!ctx) return null

    const spriteEntry = this.layerSprites.get(layerId)
    if (spriteEntry?.sprite.visible) {
      return this.getSpriteSelectionBounds(spriteEntry, ctx)
    }

    const renderer = this.circularBarsLayers.get(layerId)
    if (renderer) {
      const bounds = renderer.getBoundsRect()
      if (bounds.width <= 0 || bounds.height <= 0) return null
      return bounds
    }

    const waveform = this.waveformLayers.get(layerId)
    if (waveform) {
      const bounds = waveform.getBoundsRect()
      if (bounds.width <= 0 || bounds.height <= 0) return null
      return bounds
    }

    const stereoTrace = this.stereoTraceLayers.get(layerId)
    if (stereoTrace) {
      const bounds = stereoTrace.getBoundsRect()
      if (bounds.width <= 0 || bounds.height <= 0) return null
      return bounds
    }

    const snowLayer = this.snowLayers.get(layerId)
    if (snowLayer) {
      const bounds = snowLayer.getBoundsRect()
      if (bounds.width <= 0 || bounds.height <= 0) return null
      return bounds
    }

    const text3d = this.object3dLayers.get(layerId)
    if (text3d) {
      const bounds = text3d.getBoundsRect()
      if (bounds.width <= 0 || bounds.height <= 0) return null
      return bounds
    }

    const shader = this.shaderLayers.get(layerId)
    if (shader) {
      const bounds = shader.getBoundsRect()
      if (bounds.width <= 0 || bounds.height <= 0) return null
      return bounds
    }

    return null
  }

  setLayerSelection(
    enabled: boolean,
    onSelect?: (layerId: string | null, options?: { additive?: boolean }) => void,
    onTransform?: (layerId: string, patch: LayerTransformPatch) => void,
  ) {
    this.layerSelectionEnabled = enabled
    this.onLayerSelect = enabled ? onSelect : undefined

    this.textTransform.setEnabled(
      enabled,
      enabled && onSelect
        ? {
          onSelect,
          onTransform: onTransform ?? (() => { }),
        }
        : undefined,
    )
    for (const entry of this.layerSprites.values()) {
      this.applySpriteInteractivity(entry)
    }
    for (const [layerId, renderer] of this.circularBarsLayers) {
      this.applyCircularBarsInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.waveformLayers) {
      this.applyWaveformInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.stereoTraceLayers) {
      this.applyStereoTraceInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.snowLayers) {
      this.applySnowInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.object3dLayers) {
      this.applyText3DInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.shaderLayers) {
      this.applyShaderLayerInteractivity(layerId, renderer)
    }
  }

  /** Clear selection immediately in the compositor and notify React. */
  deselectLayer(): boolean {
    if (!this.layerSelectionEnabled || !this.onLayerSelect || !this.lastCtx) {
      return false
    }
    if (resolveSelectedLayerIds(this.lastCtx.settings).length === 0) return false

    this.lastCtx = {
      ...this.lastCtx,
      settings: {
        ...this.lastCtx.settings,
        selectedLayerId: null,
        selectedLayerIds: [],
      },
    }

    for (const entry of this.layerSprites.values()) {
      this.applySpriteInteractivity(entry)
    }
    for (const [layerId, renderer] of this.circularBarsLayers) {
      this.applyCircularBarsInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.waveformLayers) {
      this.applyWaveformInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.stereoTraceLayers) {
      this.applyStereoTraceInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.snowLayers) {
      this.applySnowInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.object3dLayers) {
      this.applyText3DInteractivity(layerId, renderer)
    }
    for (const [layerId, renderer] of this.shaderLayers) {
      this.applyShaderLayerInteractivity(layerId, renderer)
    }

    this.updateSelectionOverlay(this.lastCtx)
    this.onLayerSelect(null)
    return true
  }

  /** Deselect when the user clicks the canvas background (not text / selection UI). */
  onStagePointerDown(event: FederatedPointerEvent) {
    if (!this.layerSelectionEnabled || !this.lastCtx) return
    if (resolveSelectedLayerIds(this.lastCtx.settings).length === 0) return
    if (this.isSelectionPointerTarget(event.target as Container)) return
    this.deselectLayer()
  }

  private isSelectionPointerTarget(node: Container | null): boolean {
    if (!node) return false

    let current: Container | null = node
    while (current && current !== this.root.parent) {
      for (const entry of this.layerSprites.values()) {
        if (current === entry.sprite) return true
      }
      for (const renderer of this.circularBarsLayers.values()) {
        if (renderer.containsTarget(current)) return true
      }
      for (const renderer of this.waveformLayers.values()) {
        if (renderer.containsTarget(current)) return true
      }
      for (const renderer of this.stereoTraceLayers.values()) {
        if (renderer.containsTarget(current)) return true
      }
      for (const renderer of this.snowLayers.values()) {
        if (renderer.containsTarget(current)) return true
      }
      for (const renderer of this.object3dLayers.values()) {
        if (renderer.containsTarget(current)) return true
      }
      for (const renderer of this.shaderLayers.values()) {
        if (renderer.containsTarget(current)) return true
      }
      if (this.textTransform.isInteractiveTarget(current)) return true
      current = current.parent
    }
    return false
  }

  setInteractionCanvas(canvas: HTMLCanvasElement | null) {
    this.textTransform.setCanvas(canvas)
  }

  private getSelectableLayerTransform(layerId: string): SelectableLayerTransform | null {
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    if (!layer) return null
    if (
      layer.type === 'text'
      || layer.type === 'timer'
      || layer.type === 'image'
      || layer.type === 'video'
      || layer.type === 'circularBars'
      || layer.type === 'waveform'
      || layer.type === 'stereoTrace'
      || layer.type === 'snow'
      || layer.type === 'color'
      || layer.type === 'shape'
      || layer.type === 'text3d'
      || layer.type === 'object3d'
      || layer.type === 'shader'
    ) {
      return layer
    }
    return null
  }

  setFrequencyData(data: Uint8Array, sampleRate = 44100, fftSize = 2048) {
    this.spectrum = { data, sampleRate, fftSize }
  }

  setWaveformData(data: Uint8Array | null) {
    this.waveformData = data
  }

  setStereoWaveformData(left: Uint8Array | null, right: Uint8Array | null) {
    this.waveformDataL = left
    this.waveformDataR = right
  }

  syncLayers(layers: VisualizerLayer[], ctx: PixiCompositorContext) {
    this.lastCtx = ctx
    const structSig = this.layerStructureSignatureOf(layers)
    if (structSig !== this.layerStructureSignature) {
      this.layerStructureSignature = structSig
      this.reconcileLayers(layers, ctx)
    }
    this.applyAllLayerVisuals(ctx)
  }

  private disposeLayerEntry(id: string) {
    const entry = this.layerSprites.get(id)
    if (!entry) return
    this.root.removeChild(entry.sprite)
    destroyImageLayerFilterBundle(entry.imageFilters)
    this.releaseEntryTexture(entry)
    entry.sprite.destroy()
    this.layerSprites.delete(id)
  }

  /** Detach sprite texture without destroying Assets-managed sources. */
  private releaseEntryTexture(entry: LayerSpriteEntry) {
    entry.sprite.texture = Texture.EMPTY
    if (entry.video) {
      entry.video.pause()
      entry.video.removeAttribute('src')
      entry.video.load()
      entry.video = null
    }
    if (entry.assetKey) {
      entry.texture = null
      entry.assetKey = null
      return
    }
    entry.texture?.destroy(true)
    entry.texture = null
  }

  private createSpriteEntry(
    layer: ImageLayer | VideoLayer | TextLikeLayer | ColorLayer | ShapeLayer,
    stackIndex: number,
    kind: 'image' | 'video' | 'text' | 'timer' | 'color' | 'shape',
  ): LayerSpriteEntry {
    const sprite = new Sprite()
    sprite.anchor.set(0.5)
    sprite.zIndex = stackIndex
    this.root.addChild(sprite)

    const entry: LayerSpriteEntry = {
      sprite,
      layerId: layer.id,
      kind,
      contentKey: null,
      texture: null,
      assetKey: null,
      sourceWidth: 1,
      sourceHeight: 1,
      fitWidth: 1,
      fitHeight: 1,
      video: null,
      imageFilters: kind === 'image' || kind === 'video' ? createImageLayerFilterBundle() : undefined,
    }
    this.layerSprites.set(layer.id, entry)
    if (this.layerSelectionEnabled) this.applySpriteInteractivity(entry)
    return entry
  }

  private applySpriteInteractivity(entry: LayerSpriteEntry) {
    const { sprite, layerId } = entry
    if (this.layerSelectionEnabled) {
      if (!entry.pointerDownHandler) {
        entry.pointerDownHandler = (event: FederatedPointerEvent) => {
          this.onSelectableLayerPointerDown(layerId, event)
        }
        sprite.on('pointerdown', entry.pointerDownHandler)
      }
      sprite.eventMode = 'static'
      const selectedIds = this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : []
      const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
      const locked = layer?.locked === true
      sprite.cursor = locked || !selectedIds.includes(layerId) ? 'pointer' : 'move'
      return
    }

    if (entry.pointerDownHandler) {
      sprite.off('pointerdown', entry.pointerDownHandler)
      entry.pointerDownHandler = undefined
    }
    sprite.eventMode = 'none'
    sprite.cursor = 'default'
  }

  /** Locked layers aren't selectable; clicking one clears the current selection. */
  private onSelectableLayerPointerDown(layerId: string, event: FederatedPointerEvent) {
    if (event.button !== 0) return
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    if (layer?.locked === true) {
      event.stopPropagation()
      const selectedIds = this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : []
      if (selectedIds.length > 0 && !selectedIds.includes(layerId)) {
        this.deselectLayer()
      }
      return
    }
    this.textTransform.onLayerPointerDown(layerId, event)
  }

  private applyCircularBarsInteractivity(layerId: string, renderer: PixiCircularSpectrum) {
    const selectedIds = this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : []
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    const locked = layer?.locked === true
    if (!this.layerSelectionEnabled) {
      renderer.setSelectionInteractivity(false, false)
      return
    }

    renderer.setSelectionInteractivity(true, selectedIds.includes(layerId), (event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    }, locked)
  }

  private applyWaveformInteractivity(layerId: string, renderer: PixiWaveformRenderer) {
    if (!this.layerSelectionEnabled) {
      renderer.setPointerDownHandler(null)
      return
    }
    renderer.setPointerDownHandler((event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    })
  }

  private applyStereoTraceInteractivity(layerId: string, renderer: PixiStereoTraceRenderer) {
    if (!this.layerSelectionEnabled) {
      renderer.setPointerDownHandler(null)
      return
    }
    renderer.setPointerDownHandler((event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    })
  }

  private applySnowInteractivity(layerId: string, renderer: PixiSnowRenderer) {
    if (!this.layerSelectionEnabled) {
      renderer.setPointerDownHandler(null)
      return
    }
    renderer.setPointerDownHandler((event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    })
  }

  private applyText3DInteractivity(layerId: string, renderer: PixiObject3DRenderer) {
    const selectedIds = this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : []
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    const locked = layer?.locked === true
    if (!this.layerSelectionEnabled) {
      renderer.setSelectionInteractivity(false, false)
      return
    }

    renderer.setSelectionInteractivity(true, selectedIds.includes(layerId), (event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    }, locked)
  }

  private applyShaderLayerInteractivity(layerId: string, renderer: PixiShaderLayerRenderer) {
    const selectedIds = this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : []
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    const locked = layer?.locked === true
    if (!this.layerSelectionEnabled) {
      renderer.setSelectionInteractivity(false, false)
      return
    }

    renderer.setSelectionInteractivity(true, selectedIds.includes(layerId), (event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    }, locked)
  }

  private updateSelectionOverlay(ctx: PixiCompositorContext) {
    if (!this.layerSelectionEnabled) {
      this.textTransform.updateOverlay(null)
      return
    }

    const selectedIds = resolveSelectedLayerIds(ctx.settings)
    if (selectedIds.length === 0) {
      this.textTransform.updateOverlay(null)
      return
    }

    for (const entry of this.layerSprites.values()) {
      this.applySpriteInteractivity(entry)
    }

    const boundsList: SelectionBounds[] = []
    for (const id of selectedIds) {
      const bounds = this.getLayerSelectionBounds(id)
      if (bounds && bounds.width > 0 && bounds.height > 0) boundsList.push(bounds)
    }

    const union = unionSelectionBounds(boundsList)
    this.textTransform.updateOverlay(union)
  }

  private layerIsRenderable(layer: VisualizerLayer): boolean {
    if (!layer.visible) return false
    if (layer.type === 'specific') return false
    if (layer.type === 'circularBars') return true
    if (layer.type === 'waveform') return true
    if (layer.type === 'stereoTrace') return true
    if (layer.type === 'snow') return true
    if (layer.type === 'image') return !!(layer as ImageLayer).imageUrl
    if (layer.type === 'video') return !!(layer as VideoLayer).videoUrl
    if (layer.type === 'text') return !!(layer as TextLayer).text.trim()
    if (layer.type === 'timer') return true
    if (layer.type === 'color') return true
    if (layer.type === 'shape') return true
    if (layer.type === 'text3d') return !!(layer as Text3DLayer).text.trim()
    if (layer.type === 'object3d') {
      const obj = layer as Object3DLayer
      const template = this.object3dTemplates.get(obj.templateId)
      if (template?.data.source === 'text') return !!(obj.text ?? template.data.previewText ?? '').trim()
      if (template?.data.source === 'model') return !!template.data.modelUrl
      if (template?.data.source === 'code') return !!(template.data.sceneCode ?? '').trim()
      return true
    }
    if (layer.type === 'shader') return !!(layer as ShaderLayer).presetId
    return false
  }

  private circularBarsConfig(layer: CircularBarsLayer): CircularSpectrumSettings {
    const bandPass = clampSpectrumBandPass(
      layer.highPassHz ?? DEFAULT_CIRCULAR_SPECTRUM.highPassHz,
      layer.lowPassHz ?? DEFAULT_CIRCULAR_SPECTRUM.lowPassHz,
    )
    return {
      enabled: true,
      zIndex: 0,
      innerRadius: layer.innerRadius,
      maxBarLength: layer.maxBarLength,
      barCount: layer.barCount,
      ringCount: layer.ringCount,
      barWidth: layer.barWidth,
      rotationSpeed: layer.rotationSpeed,
      opacity: layer.opacity,
      style: normalizeCircularBarsStyle(layer.style),
      highPassHz: bandPass.highPassHz,
      lowPassHz: bandPass.lowPassHz,
      primaryColor: layer.primaryColor,
      secondaryColor: layer.secondaryColor,
    }
  }

  private reconcileCircularBarsLayers(layers: VisualizerLayer[]) {
    const wanted = new Set<string>()
    for (const layer of layers) {
      if (layer.type !== 'circularBars' || !layer.visible) continue
      wanted.add(layer.id)
      if (!this.circularBarsLayers.has(layer.id)) {
        const renderer = new PixiCircularSpectrum(this.root)
        this.circularBarsLayers.set(layer.id, renderer)
        if (this.layerSelectionEnabled) {
          this.applyCircularBarsInteractivity(layer.id, renderer)
        }
      }
    }
    for (const id of [...this.circularBarsLayers.keys()]) {
      if (!wanted.has(id)) {
        this.circularBarsLayers.get(id)?.dispose()
        this.circularBarsLayers.delete(id)
      }
    }
  }

  private reconcileShaderLayers(layers: VisualizerLayer[]) {
    const wanted = new Set<string>()
    for (const layer of layers) {
      if (layer.type !== 'shader' || !this.layerIsRenderable(layer)) continue
      wanted.add(layer.id)
      if (!this.shaderLayers.has(layer.id)) {
        const renderer = new PixiShaderLayerRenderer(this.root)
        this.shaderLayers.set(layer.id, renderer)
        if (this.layerSelectionEnabled) {
          this.applyShaderLayerInteractivity(layer.id, renderer)
        }
      }
    }
    for (const id of [...this.shaderLayers.keys()]) {
      if (!wanted.has(id)) {
        this.shaderLayers.get(id)?.dispose()
        this.shaderLayers.delete(id)
      }
    }
  }

  private reconcileText3DLayers(layers: VisualizerLayer[]) {
    const wanted = new Set<string>()
    for (const layer of layers) {
      if (!isObject3DLike(layer) || !this.layerIsRenderable(layer)) continue
      wanted.add(layer.id)
      if (!this.object3dLayers.has(layer.id)) {
        const renderer = new PixiObject3DRenderer(this.root)
        this.object3dLayers.set(layer.id, renderer)
        if (this.layerSelectionEnabled) {
          this.applyText3DInteractivity(layer.id, renderer)
        }
      }
    }
    for (const id of [...this.object3dLayers.keys()]) {
      if (!wanted.has(id)) {
        this.object3dLayers.get(id)?.dispose()
        this.object3dLayers.delete(id)
      }
    }
  }

  private stackIndexForLayer(layers: VisualizerLayer[], layerId: string): number {
    let index = 0
    for (const layer of layers) {
      if (!this.layerIsRenderable(layer)) continue
      if (layer.id === layerId) return index
      index += 1
    }
    return index
  }

  private reconcileLayers(layers: VisualizerLayer[], ctx: PixiCompositorContext) {
    const wantedSpriteIds = new Set<string>()
    let stackIndex = 0

    for (const layer of layers) {
      if (
        layer.type === 'circularBars'
        || layer.type === 'waveform'
        || layer.type === 'stereoTrace'
        || layer.type === 'snow'
      ) {
        if (layer.visible) stackIndex += 1
        continue
      }
      if (isObject3DLike(layer)) {
        if (this.layerIsRenderable(layer)) stackIndex += 1
        continue
      }
      if (layer.type === 'shader') {
        if (this.layerIsRenderable(layer)) stackIndex += 1
        continue
      }
      if (!this.layerIsRenderable(layer)) continue

      wantedSpriteIds.add(layer.id)
      let entry = this.layerSprites.get(layer.id)

      if (layer.type === 'image') {
        const img = layer as ImageLayer
        if (!entry) {
          entry = this.createSpriteEntry(img, stackIndex, 'image')
          this.trackPendingLoad(layer.id, this.loadImageTexture(layer.id, img.imageUrl!, ctx))
        } else if (entry.contentKey !== img.imageUrl) {
          this.trackPendingLoad(layer.id, this.loadImageTexture(layer.id, img.imageUrl!, ctx))
        }
      } else if (layer.type === 'video') {
        const video = layer as VideoLayer
        if (!entry) {
          entry = this.createSpriteEntry(video, stackIndex, 'video')
          this.trackPendingLoad(layer.id, this.loadVideoTexture(layer.id, video, ctx))
        } else if (entry.contentKey !== video.videoUrl) {
          this.trackPendingLoad(layer.id, this.loadVideoTexture(layer.id, video, ctx))
        }
      } else if (layer.type === 'text') {
        const text = layer as TextLayer
        const key = textLayerContentKey(text)
        if (!entry) {
          entry = this.createSpriteEntry(text, stackIndex, 'text')
          this.applyTextTexture(layer.id, text, ctx)
        } else if (entry.contentKey !== key) {
          this.applyTextTexture(layer.id, text, ctx)
        }
      } else if (layer.type === 'timer') {
        const timer = layer as TimerLayer
        const key = timerLayerContentKey(timer, ctx.audio.time)
        if (!entry) {
          entry = this.createSpriteEntry(timer, stackIndex, 'timer')
          this.applyTimerTexture(layer.id, timer, ctx)
        } else if (entry.contentKey !== key) {
          this.applyTimerTexture(layer.id, timer, ctx)
        }
      } else if (layer.type === 'color') {
        const color = layer as ColorLayer
        const key = colorLayerContentKey(color, ctx.size.width, ctx.size.height)
        if (!entry) {
          entry = this.createSpriteEntry(color, stackIndex, 'color')
          this.applyColorTexture(layer.id, color, ctx)
        } else if (entry.contentKey !== key) {
          this.applyColorTexture(layer.id, color, ctx)
        }
      } else if (layer.type === 'shape') {
        const shape = layer as ShapeLayer
        const key = shapeLayerContentKey(shape, ctx.size.width, ctx.size.height)
        if (!entry) {
          entry = this.createSpriteEntry(shape, stackIndex, 'shape')
          this.applyShapeTexture(layer.id, shape, ctx)
        } else if (entry.contentKey !== key) {
          this.applyShapeTexture(layer.id, shape, ctx)
        }
      }

      entry!.sprite.zIndex = stackIndex
      stackIndex += 1
    }

    for (const id of [...this.layerSprites.keys()]) {
      if (!wantedSpriteIds.has(id)) this.disposeLayerEntry(id)
    }

    this.reconcileCircularBarsLayers(layers)
    this.reconcileWaveformLayers(layers)
    this.reconcileStereoTraceLayers(layers)
    this.reconcileSnowLayers(layers)
    this.reconcileText3DLayers(layers)
    this.reconcileShaderLayers(layers)
  }

  private reconcileWaveformLayers(layers: VisualizerLayer[]) {
    const wanted = new Set<string>()
    for (const layer of layers) {
      if (layer.type !== 'waveform' || !layer.visible) continue
      wanted.add(layer.id)
      if (!this.waveformLayers.has(layer.id)) {
        const renderer = new PixiWaveformRenderer(this.root)
        this.waveformLayers.set(layer.id, renderer)
        if (this.layerSelectionEnabled) {
          this.applyWaveformInteractivity(layer.id, renderer)
        }
      }
    }
    for (const id of [...this.waveformLayers.keys()]) {
      if (!wanted.has(id)) {
        this.waveformLayers.get(id)?.dispose()
        this.waveformLayers.delete(id)
      }
    }
  }

  private reconcileStereoTraceLayers(layers: VisualizerLayer[]) {
    const wanted = new Set<string>()
    for (const layer of layers) {
      if (layer.type !== 'stereoTrace' || !layer.visible) continue
      wanted.add(layer.id)
      if (!this.stereoTraceLayers.has(layer.id)) {
        const renderer = new PixiStereoTraceRenderer(this.root)
        this.stereoTraceLayers.set(layer.id, renderer)
        if (this.layerSelectionEnabled) {
          this.applyStereoTraceInteractivity(layer.id, renderer)
        }
      }
    }
    for (const id of [...this.stereoTraceLayers.keys()]) {
      if (!wanted.has(id)) {
        this.stereoTraceLayers.get(id)?.dispose()
        this.stereoTraceLayers.delete(id)
      }
    }
  }

  private reconcileSnowLayers(layers: VisualizerLayer[]) {
    const wanted = new Set<string>()
    for (const layer of layers) {
      if (layer.type !== 'snow' || !layer.visible) continue
      wanted.add(layer.id)
      if (!this.snowLayers.has(layer.id)) {
        const renderer = new PixiSnowRenderer(this.root)
        this.snowLayers.set(layer.id, renderer)
        if (this.layerSelectionEnabled) {
          this.applySnowInteractivity(layer.id, renderer)
        }
      }
    }
    for (const id of [...this.snowLayers.keys()]) {
      if (!wanted.has(id)) {
        this.snowLayers.get(id)?.dispose()
        this.snowLayers.delete(id)
      }
    }
  }

  private applyTransform(
    entry: LayerSpriteEntry,
    layer: ImageLayer | VideoLayer | TextLikeLayer | ColorLayer | ShapeLayer,
    ctx: PixiCompositorContext,
    flipH = false,
    flipV = false,
    tint = '#ffffff',
    scaleMul = 1,
    offsetXAdd = 0,
    offsetYAdd = 0,
    rotationAddDeg = 0,
  ) {
    const { width, height } = ctx.size
    const baseX = (layer.offsetX ?? 0) * width * 0.5
    const baseY = -(layer.offsetY ?? 0) * height * 0.5

    entry.sprite.position.set(
      width / 2 + baseX + offsetXAdd,
      height / 2 + baseY + offsetYAdd,
    )
    entry.sprite.rotation = -(((layer.rotation ?? 0) + rotationAddDeg) * Math.PI) / 180

    const texW = entry.sourceWidth || entry.texture?.width || 1
    const texH = entry.sourceHeight || entry.texture?.height || 1
    const axisScaleX = layer.scaleX ?? 1
    const axisScaleY = layer.scaleY ?? 1
    const sx = (entry.fitWidth / texW) * scaleMul * axisScaleX * (flipH ? -1 : 1)
    const sy = (entry.fitHeight / texH) * scaleMul * axisScaleY * (flipV ? -1 : 1)
    entry.sprite.scale.set(sx, sy)

    if (layer.type === 'image' || layer.type === 'video') {
      entry.sprite.tint = hexToPixiTint(tint)
    } else {
      entry.sprite.tint = 0xffffff
    }

    if (this.layerSelectionEnabled && entry.texture) {
      const displayW = Math.max(1, entry.fitWidth * Math.abs(scaleMul) * Math.abs(axisScaleX))
      const displayH = Math.max(1, entry.fitHeight * Math.abs(scaleMul) * Math.abs(axisScaleY))
      const absSx = Math.max(1e-6, Math.abs(sx))
      const absSy = Math.max(1e-6, Math.abs(sy))
      entry.sprite.hitArea = new Rectangle(
        -(displayW / absSx) / 2,
        -(displayH / absSy) / 2,
        displayW / absSx,
        displayH / absSy,
      )
    } else {
      entry.sprite.hitArea = null
    }
  }

  private getSpriteDisplaySize(entry: LayerSpriteEntry): { width: number; height: number } {
    const texW = Math.max(1, entry.sourceWidth)
    const texH = Math.max(1, entry.sourceHeight)
    const fitW = Math.max(1, entry.fitWidth)
    const fitH = Math.max(1, entry.fitHeight)
    const scaleMulX = (Math.abs(entry.sprite.scale.x) * texW) / fitW
    const scaleMulY = (Math.abs(entry.sprite.scale.y) * texH) / fitH
    return {
      width: fitW * scaleMulX,
      height: fitH * scaleMulY,
    }
  }

  private getSpriteSelectionBounds(
    entry: LayerSpriteEntry,
    ctx: PixiCompositorContext,
  ): SelectionBounds {
    const sprite = entry.sprite
    const { width: displayW, height: displayH } = this.getSpriteDisplaySize(entry)
    const cx = sprite.x
    const cy = sprite.y
    const rot = sprite.rotation

    let x: number
    let y: number
    let width: number
    let height: number

    if (Math.abs(rot) < 1e-6) {
      x = cx - displayW / 2
      y = cy - displayH / 2
      width = displayW
      height = displayH
    } else {
      const cos = Math.cos(rot)
      const sin = Math.sin(rot)
      const hw = displayW / 2
      const hh = displayH / 2
      const corners = [
        { x: -hw, y: -hh },
        { x: hw, y: -hh },
        { x: hw, y: hh },
        { x: -hw, y: hh },
      ]
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity
      for (const c of corners) {
        const gx = cx + c.x * cos - c.y * sin
        const gy = cy + c.x * sin + c.y * cos
        minX = Math.min(minX, gx)
        minY = Math.min(minY, gy)
        maxX = Math.max(maxX, gx)
        maxY = Math.max(maxY, gy)
      }
      x = minX
      y = minY
      width = maxX - minX
      height = maxY - minY
    }

    if (entry.kind === 'image' || entry.kind === 'video') {
      const layer = ctx.settings.layers?.find((l) => l.id === entry.layerId)
      const fit =
        layer?.type === 'image'
          ? imageLayerFit(layer)
          : layer?.type === 'video'
            ? videoLayerFit(layer)
            : null
      if (fit === 'cover') {
        const viewW = ctx.size.width
        const viewH = ctx.size.height
        const overflows =
          x < -0.5
          || y < -0.5
          || x + width > viewW + 0.5
          || y + height > viewH + 0.5
        if (overflows) {
          const right = Math.min(viewW, x + width)
          const bottom = Math.min(viewH, y + height)
          x = Math.max(0, x)
          y = Math.max(0, y)
          width = Math.max(0, right - x)
          height = Math.max(0, bottom - y)
        }
      }
    }

    return { x, y, width, height }
  }

  private fitImageLayer(entry: LayerSpriteEntry, layer: ImageLayer, ctx: PixiCompositorContext) {
    if (!entry.texture) return

    const view = pixelView(ctx.size)
    const fit = imageLayerFit(layer)

    if (fit === 'cover') {
      const cover = computeCoverPlaneSize(
        entry.sourceWidth,
        entry.sourceHeight,
        view,
        layer.scale ?? 1,
      )
      entry.fitWidth = cover.width
      entry.fitHeight = cover.height
    } else {
      const contain = computeContainPlaneSize(
        entry.sourceWidth,
        entry.sourceHeight,
        view,
        layer.scale ?? 1,
      )
      entry.fitWidth = contain.width
      entry.fitHeight = contain.height
    }

    entry.sprite.alpha = layer.opacity
    this.applyTransform(
      entry,
      layer,
      ctx,
      layer.flipH,
      layer.flipV,
      layer.tint || '#ffffff',
    )
  }

  private fitVideoLayer(entry: LayerSpriteEntry, layer: VideoLayer, ctx: PixiCompositorContext) {
    if (!entry.texture) return

    const view = pixelView(ctx.size)
    const fit = videoLayerFit(layer)

    if (fit === 'cover') {
      const cover = computeCoverPlaneSize(
        entry.sourceWidth,
        entry.sourceHeight,
        view,
        layer.scale ?? 1,
      )
      entry.fitWidth = cover.width
      entry.fitHeight = cover.height
    } else {
      const contain = computeContainPlaneSize(
        entry.sourceWidth,
        entry.sourceHeight,
        view,
        layer.scale ?? 1,
      )
      entry.fitWidth = contain.width
      entry.fitHeight = contain.height
    }

    entry.sprite.alpha = layer.opacity
    this.applyTransform(
      entry,
      layer,
      ctx,
      layer.flipH,
      layer.flipV,
      layer.tint || '#ffffff',
    )
  }

  private fitTextLayer(entry: LayerSpriteEntry, layer: TextLikeLayer, ctx: PixiCompositorContext) {
    if (!entry.texture) return

    const view = pixelView(ctx.size)
    const plane = computeTextPlaneSize(
      entry.sourceWidth,
      entry.sourceHeight,
      view,
      ctx.size.height,
      layer.fontSize,
      layer.scale ?? 1,
      {
        relativeToViewport: true,
        referenceViewportHeight: referenceViewportHeight(ctx.settings.aspectRatio),
      },
    )
    entry.fitWidth = plane.width
    entry.fitHeight = plane.height

    entry.sprite.alpha = layer.opacity
    this.applyTransform(entry, layer, ctx)
  }

  private fitColorLayer(entry: LayerSpriteEntry, layer: ColorLayer, ctx: PixiCompositorContext) {
    if (!entry.texture) return

    const view = pixelView(ctx.size)
    const widthFrac = Math.max(0.05, Math.min(1, layer.width ?? 1))
    const heightFrac = Math.max(0.05, Math.min(1, layer.height ?? 1))
    const scale = layer.scale ?? 1

    entry.fitWidth = view.width * widthFrac * scale
    entry.fitHeight = view.height * heightFrac * scale
    entry.sprite.alpha = layer.opacity
    this.applyTransform(entry, layer, ctx)
  }

  private fitShapeLayer(entry: LayerSpriteEntry, layer: ShapeLayer, ctx: PixiCompositorContext) {
    if (!entry.texture) return

    const view = pixelView(ctx.size)
    const widthFrac = Math.max(0.05, Math.min(1, layer.width ?? 0.35))
    const heightFrac = Math.max(0.05, Math.min(1, layer.height ?? 0.35))
    const scale = layer.scale ?? 1
    const shape = layer.shape ?? 'rectangle'

    if (shape === 'circle' || shape === 'star' || shape === 'hexagon') {
      const diameter = Math.min(view.width, view.height) * widthFrac * scale
      entry.fitWidth = diameter
      entry.fitHeight = diameter
    } else if (shape === 'line') {
      entry.fitWidth = view.width * widthFrac * scale
      entry.fitHeight = Math.max(4, layer.strokeWidth || 4) * scale
    } else {
      entry.fitWidth = view.width * widthFrac * scale
      entry.fitHeight = view.height * heightFrac * scale
    }

    entry.sprite.alpha = layer.opacity
    this.applyTransform(entry, layer, ctx)
  }

  private applyColorTexture(layerId: string, layer: ColorLayer, ctx: PixiCompositorContext) {
    const entry = this.layerSprites.get(layerId)
    if (!entry) return

    const key = colorLayerContentKey(layer, ctx.size.width, ctx.size.height)
    if (entry.contentKey === key && entry.texture) return

    entry.contentKey = key
    if (entry.texture) this.releaseEntryTexture(entry)

    const { canvas, width, height } = createColorLayerCanvas({
      layer,
      viewportWidth: ctx.size.width,
      viewportHeight: ctx.size.height,
    })

    const texture = Texture.from(canvas)
    entry.texture = texture
    entry.sprite.texture = texture
    entry.sourceWidth = width
    entry.sourceHeight = height
    this.fitColorLayer(entry, layer, ctx)
  }

  private applyShapeTexture(layerId: string, layer: ShapeLayer, ctx: PixiCompositorContext) {
    const entry = this.layerSprites.get(layerId)
    if (!entry) return

    const key = shapeLayerContentKey(layer, ctx.size.width, ctx.size.height)
    if (entry.contentKey === key && entry.texture) return

    entry.contentKey = key
    if (entry.texture) this.releaseEntryTexture(entry)

    const { canvas, width, height } = createShapeLayerCanvas({
      layer,
      viewportWidth: ctx.size.width,
      viewportHeight: ctx.size.height,
    })

    const texture = Texture.from(canvas)
    entry.texture = texture
    entry.sprite.texture = texture
    entry.sourceWidth = width
    entry.sourceHeight = height
    this.fitShapeLayer(entry, layer, ctx)
  }

  private trackPendingLoad(layerId: string, load: Promise<void>) {
    const tracked = load.finally(() => {
      if (this.pendingLoads.get(layerId) === tracked) {
        this.pendingLoads.delete(layerId)
      }
    })
    this.pendingLoads.set(layerId, tracked)
  }

  /**
   * Resolves once every in-flight image/video texture load has settled.
   * Used by offline export so Remotion does not capture frames before sprites have textures.
   */
  async waitForAssetsReady(timeoutMs = 30_000): Promise<void> {
    const deadline = Date.now() + timeoutMs
    while (this.pendingLoads.size > 0 && !this.disposed) {
      const remaining = deadline - Date.now()
      if (remaining <= 0) break
      const pending = Promise.all([...this.pendingLoads.values()])
      await Promise.race([
        pending,
        new Promise<void>((resolve) => {
          setTimeout(resolve, remaining)
        }),
      ])
      // A settle can kick off a replace load; loop until the map is empty or we time out.
      if (this.pendingLoads.size === 0) break
      if (Date.now() >= deadline) break
    }
  }

  /** Drop cached text/timer canvases so the next sync rebuilds them (e.g. after fonts load). */
  invalidateTextContent() {
    for (const entry of this.layerSprites.values()) {
      if (entry.kind === 'text' || entry.kind === 'timer') {
        entry.contentKey = null
      }
    }
  }

  private async loadImageTexture(layerId: string, url: string, _ctx: PixiCompositorContext) {
    const entry = this.layerSprites.get(layerId)
    if (!entry || entry.contentKey === url) return

    entry.contentKey = url

    try {
      const { texture, width, height, assetKey } = await loadPixiImageSource(url)
      if (this.disposed || entry.contentKey !== url) {
        if (!assetKey) texture.destroy(true)
        return
      }

      if (entry.texture) this.releaseEntryTexture(entry)

      entry.texture = texture
      entry.assetKey = assetKey
      entry.sprite.texture = texture
      entry.sourceWidth = width
      entry.sourceHeight = height

      const ctxNow = this.lastCtx
      if (ctxNow) {
        const layer = ctxNow.settings.layers?.find((l) => l.id === layerId) as ImageLayer | undefined
        if (layer) {
          if (this.layerSelectionEnabled) this.applySpriteInteractivity(entry)
          this.fitImageLayer(entry, layer, ctxNow)
        }
      }
      this.onInvalidate?.()
    } catch {
      if (entry.contentKey === url) entry.contentKey = null
    }
  }

  private async loadVideoTexture(layerId: string, layer: VideoLayer, ctx: PixiCompositorContext) {
    const entry = this.layerSprites.get(layerId)
    const url = layer.videoUrl
    if (!entry || !url || entry.contentKey === url) return

    entry.contentKey = url

    try {
      const { texture, width, height, video } = await loadPixiVideoSource(url, {
        muted: layer.muted,
        loop: layer.loop,
      })
      if (this.disposed || entry.contentKey !== url) {
        video.pause()
        video.removeAttribute('src')
        video.load()
        texture.destroy(true)
        return
      }

      if (entry.texture) this.releaseEntryTexture(entry)

      entry.texture = texture
      entry.assetKey = null
      entry.video = video
      entry.sprite.texture = texture
      entry.sourceWidth = width
      entry.sourceHeight = height

      const ctxNow = this.lastCtx ?? ctx
      const live = ctxNow.settings.layers?.find((l) => l.id === layerId) as VideoLayer | undefined
      if (live) {
        if (this.layerSelectionEnabled) this.applySpriteInteractivity(entry)
        this.fitVideoLayer(entry, live, ctxNow)
        this.syncVideoPlayback(entry, live, ctxNow.audio.time)
      }
      this.onInvalidate?.()
    } catch {
      if (entry.contentKey === url) entry.contentKey = null
    }
  }

  private syncVideoPlayback(entry: LayerSpriteEntry, layer: VideoLayer, audioTime: number) {
    const video = entry.video
    if (!video) return

    video.muted = layer.muted
    video.defaultMuted = layer.muted
    video.loop = layer.loop

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
    let targetTime = Math.max(0, audioTime)
    if (duration > 0) {
      if (layer.loop) {
        targetTime = targetTime % duration
      } else {
        targetTime = Math.min(targetTime, duration)
      }
    }

    if (layer.syncToAudio) {
      if (Math.abs(video.currentTime - targetTime) > 0.25) {
        try {
          video.currentTime = targetTime
        } catch {
          /* seek may fail before metadata */
        }
      }
      if (this.audioSeemsPlaying && layer.visible) {
        if (video.paused) void video.play().catch(() => {})
      } else if (!video.paused) {
        video.pause()
      }
      return
    }

    if (layer.visible) {
      if (video.paused) void video.play().catch(() => {})
    } else if (!video.paused) {
      video.pause()
    }
  }

  private applyTextTexture(layerId: string, layer: TextLayer, ctx: PixiCompositorContext) {
    const entry = this.layerSprites.get(layerId)
    if (!entry) return

    const key = textLayerContentKey(layer)
    if (entry.contentKey === key && entry.texture) return

    entry.contentKey = key
    if (entry.texture) this.releaseEntryTexture(entry)

    const { canvas, width, height } = createTextLayerCanvas({
      text: layer.text,
      color: layer.color,
      fontFamily: layer.fontFamily,
      fontWeight: layer.fontWeight,
      fontStyle: layer.fontStyle,
      textAlign: layer.textAlign,
      letterSpacing: layer.letterSpacing,
      lineHeight: layer.lineHeight,
      textTransform: layer.textTransform,
      strokeWidth: layer.strokeWidth,
      strokeColor: layer.strokeColor,
      shadowEnabled: layer.shadowEnabled,
      shadowBlur: layer.shadowBlur,
      shadowColor: layer.shadowColor,
      shadowOffsetX: layer.shadowOffsetX,
      shadowOffsetY: layer.shadowOffsetY,
    })

    const texture = Texture.from(canvas)
    entry.texture = texture
    entry.sprite.texture = texture
    entry.sourceWidth = width
    entry.sourceHeight = height
    this.fitTextLayer(entry, layer, ctx)
  }

  private applyTimerTexture(layerId: string, layer: TimerLayer, ctx: PixiCompositorContext) {
    const entry = this.layerSprites.get(layerId)
    if (!entry) return

    const trackSeconds = ctx.audio.time
    const displayText = formatTrackTime(trackSeconds)
    const key = timerLayerContentKey(layer, trackSeconds)
    if (entry.contentKey === key && entry.texture) return

    entry.contentKey = key
    if (entry.texture) this.releaseEntryTexture(entry)

    const { canvas, width, height } = createTextLayerCanvas({
      text: displayText,
      color: layer.color,
      fontFamily: layer.fontFamily,
      fontWeight: layer.fontWeight,
      fontStyle: layer.fontStyle,
      textAlign: layer.textAlign,
      letterSpacing: layer.letterSpacing,
      lineHeight: layer.lineHeight,
      textTransform: layer.textTransform,
      strokeWidth: layer.strokeWidth,
      strokeColor: layer.strokeColor,
      shadowEnabled: layer.shadowEnabled,
      shadowBlur: layer.shadowBlur,
      shadowColor: layer.shadowColor,
      shadowOffsetX: layer.shadowOffsetX,
      shadowOffsetY: layer.shadowOffsetY,
    })

    const texture = Texture.from(canvas)
    entry.texture = texture
    entry.sprite.texture = texture
    entry.sourceWidth = width
    entry.sourceHeight = height
    this.fitTextLayer(entry, layer, ctx)
  }

  private refitAllLayers(ctx: PixiCompositorContext) {
    for (const [layerId, entry] of this.layerSprites) {
      const layer = ctx.settings.layers?.find((l) => l.id === layerId)
      if (!layer || !entry.texture) continue
      if (layer.type === 'image') {
        this.fitImageLayer(entry, layer as ImageLayer, ctx)
      } else if (layer.type === 'video') {
        this.fitVideoLayer(entry, layer as VideoLayer, ctx)
      } else if (layer.type === 'text') {
        this.fitTextLayer(entry, layer as TextLayer, ctx)
      } else if (layer.type === 'timer') {
        this.fitTextLayer(entry, layer as TimerLayer, ctx)
      } else if (layer.type === 'color') {
        this.fitColorLayer(entry, layer as ColorLayer, ctx)
      } else if (layer.type === 'shape') {
        this.fitShapeLayer(entry, layer as ShapeLayer, ctx)
      }
    }
  }

  private applyAllLayerVisuals(ctx: PixiCompositorContext) {
    for (const layer of ctx.settings.layers ?? []) {
      const entry = this.layerSprites.get(layer.id)
      if (!entry) continue

      entry.sprite.visible = this.layerIsRenderable(layer)

      if (layer.type === 'image') {
        const img = layer as ImageLayer
        const preview = this.textTransform.getDragPreview(layer.id)
        const effective = preview ? { ...img, ...preview } : img
        if (entry.texture) {
          this.fitImageLayer(entry, effective, ctx)
        } else {
          this.applyTransform(entry, effective, ctx, effective.flipH, effective.flipV, effective.tint || '#ffffff')
        }
        syncImageLayerSpriteFilters(
          entry.sprite,
          effective,
          entry.imageFilters,
          ctx.audio.time,
          ctx.audio,
          ctx.settings.intensity,
        )
      } else if (layer.type === 'video') {
        const video = layer as VideoLayer
        const preview = this.textTransform.getDragPreview(layer.id)
        const effective = preview ? { ...video, ...preview } : video
        if (entry.texture) {
          this.fitVideoLayer(entry, effective, ctx)
        } else {
          this.applyTransform(entry, effective, ctx, effective.flipH, effective.flipV, effective.tint || '#ffffff')
        }
        syncImageLayerSpriteFilters(
          entry.sprite,
          effective,
          entry.imageFilters,
          ctx.audio.time,
          ctx.audio,
          ctx.settings.intensity,
        )
        this.syncVideoPlayback(entry, effective, ctx.audio.time)
      } else if (layer.type === 'text') {
        const text = layer as TextLayer
        const preview = this.textTransform.getDragPreview(layer.id)
        const effective = preview ? { ...text, ...preview } : text
        const key = textLayerContentKey(text)
        if (entry.contentKey !== key || !entry.texture) {
          this.applyTextTexture(layer.id, effective, ctx)
        } else {
          this.fitTextLayer(entry, effective, ctx)
        }
      } else if (layer.type === 'timer') {
        const timer = layer as TimerLayer
        const preview = this.textTransform.getDragPreview(layer.id)
        const effective = preview ? { ...timer, ...preview } : timer
        const key = timerLayerContentKey(effective, ctx.audio.time)
        if (entry.contentKey !== key || !entry.texture) {
          this.applyTimerTexture(layer.id, effective, ctx)
        } else {
          this.fitTextLayer(entry, effective, ctx)
        }
      } else if (layer.type === 'color') {
        const color = layer as ColorLayer
        const preview = this.textTransform.getDragPreview(layer.id)
        const effective = preview ? { ...color, ...preview } : color
        const key = colorLayerContentKey(effective, ctx.size.width, ctx.size.height)
        if (entry.contentKey !== key || !entry.texture) {
          this.applyColorTexture(layer.id, effective, ctx)
        } else {
          this.fitColorLayer(entry, effective, ctx)
        }
      } else if (layer.type === 'shape') {
        const shape = layer as ShapeLayer
        const preview = this.textTransform.getDragPreview(layer.id)
        const effective = preview ? { ...shape, ...preview } : shape
        const key = shapeLayerContentKey(effective, ctx.size.width, ctx.size.height)
        if (entry.contentKey !== key || !entry.texture) {
          this.applyShapeTexture(layer.id, effective, ctx)
        } else {
          this.fitShapeLayer(entry, effective, ctx)
        }
      }
    }
  }

  private applyLayerModulations(ctx: PixiCompositorContext) {
    const { audio, settings, elapsed } = ctx
    const bands = settings.frequencyBands ?? []
    this.bandHitStore.update(bands, this.spectrum, performance.now(), settings.spectrumBandHalfWidthLog)
    const mix = settings.intensity * audio.intensity
    const view = pixelView(ctx.size)

    for (const layer of settings.layers ?? []) {
      if (!this.layerIsRenderable(layer)) continue

      const entry = this.layerSprites.get(layer.id)
      if (!entry) continue

      let transformLayer = layer as ImageLayer | VideoLayer | TextLikeLayer | ColorLayer | ShapeLayer
      if (this.layerSelectionEnabled) {
        const preview = this.textTransform.getDragPreview(layer.id)
        if (preview) {
          transformLayer = { ...transformLayer, ...preview }
        }
      }

      const deltas = computeLayerModulationDeltas(
        layer,
        audio,
        elapsed,
        mix,
        view.width,
        view.height,
        bands,
        this.bandHitStore,
      )

      const flipH =
        layer.type === 'image' || layer.type === 'video'
          ? (layer as ImageLayer | VideoLayer).flipH
          : false
      const flipV =
        layer.type === 'image' || layer.type === 'video'
          ? (layer as ImageLayer | VideoLayer).flipV
          : false
      const scaleMul = deltas.scaleMul * deltas.fontSizeMul
      const tint =
        layer.type === 'image' || layer.type === 'video'
          ? (layer as ImageLayer | VideoLayer).tint || '#ffffff'
          : '#ffffff'

      this.applyTransform(
        entry,
        transformLayer,
        ctx,
        flipH,
        flipV,
        tint,
        scaleMul,
        deltas.offsetXAdd,
        deltas.offsetYAdd,
        deltas.rotationAddDeg,
      )
      entry.sprite.alpha = Math.min(1, layer.opacity + deltas.opacityAdd)
    }
  }

  private updateCircularBarsLayers(ctx: PixiCompositorContext, dt: number) {
    const { settings, audio, elapsed, size } = ctx
    const layers = settings.layers ?? []
    const mix = settings.intensity * audio.intensity
    const view = pixelView(size)

    for (const layer of layers) {
      if (layer.type !== 'circularBars' || !layer.visible) continue
      const bars = layer as CircularBarsLayer
      const renderer = this.circularBarsLayers.get(bars.id)
      if (!renderer) continue

      const deltas = computeLayerModulationDeltas(
        bars,
        audio,
        elapsed,
        mix,
        view.width,
        view.height,
        settings.frequencyBands ?? [],
        this.bandHitStore,
      )

      const preview = this.layerSelectionEnabled
        ? this.textTransform.getDragPreview(bars.id)
        : null
      const effectiveOffsetX = preview?.offsetX ?? bars.offsetX
      const effectiveOffsetY = preview?.offsetY ?? bars.offsetY
      const effectiveScale = preview?.scale ?? bars.scale
      const effectiveScaleX = preview?.scaleX ?? bars.scaleX ?? 1
      const effectiveScaleY = preview?.scaleY ?? bars.scaleY ?? 1

      const halfW = Math.max(1, view.width * 0.5)
      const halfH = Math.max(1, view.height * 0.5)

      renderer.updateConfig(
        this.circularBarsConfig(bars),
        settings,
        size,
        elapsed,
        dt,
        this.spectrum?.data ?? null,
        this.spectrum
          ? { sampleRate: this.spectrum.sampleRate, fftSize: this.spectrum.fftSize }
          : null,
        {
          offsetX: effectiveOffsetX + deltas.offsetXAdd / halfW,
          offsetY: -effectiveOffsetY + deltas.offsetYAdd / halfH,
          scale: effectiveScale * deltas.scaleMul,
          scaleX: effectiveScaleX,
          scaleY: effectiveScaleY,
          rotation: bars.rotation + deltas.rotationAddDeg,
          opacity: Math.min(1, bars.opacity + deltas.opacityAdd),
          zIndex: this.stackIndexForLayer(layers, bars.id),
        },
      )

      if (this.layerSelectionEnabled) {
        this.applyCircularBarsInteractivity(bars.id, renderer)
      }
    }
  }

  private updateWaveformLayers(ctx: PixiCompositorContext) {
    const { settings, audio, elapsed, size } = ctx
    const layers = settings.layers ?? []
    const mix = settings.intensity * audio.intensity
    const view = pixelView(size)

    for (const layer of layers) {
      if (layer.type !== 'waveform' || !layer.visible) continue
      const wave = layer as WaveformLayer
      const renderer = this.waveformLayers.get(wave.id)
      if (!renderer) continue

      const deltas = computeLayerModulationDeltas(
        wave,
        audio,
        elapsed,
        mix,
        view.width,
        view.height,
        settings.frequencyBands ?? [],
        this.bandHitStore,
      )

      const preview = this.layerSelectionEnabled
        ? this.textTransform.getDragPreview(wave.id)
        : null
      const effectiveOffsetX = preview?.offsetX ?? wave.offsetX
      const effectiveOffsetY = preview?.offsetY ?? wave.offsetY
      const effectiveScale = preview?.scale ?? wave.scale
      const effectiveScaleX = preview?.scaleX ?? wave.scaleX ?? 1
      const effectiveScaleY = preview?.scaleY ?? wave.scaleY ?? 1

      const halfW = Math.max(1, view.width * 0.5)
      const halfH = Math.max(1, view.height * 0.5)

      // Layer offsetY is up-positive in editor space; Pixi Y grows down.
      renderer.update(
        wave,
        size,
        this.spectrum?.data ?? null,
        elapsed,
        {
          offsetX: effectiveOffsetX + deltas.offsetXAdd / halfW,
          offsetY: -effectiveOffsetY + deltas.offsetYAdd / halfH,
          scale: effectiveScale * deltas.scaleMul,
          scaleX: effectiveScaleX,
          scaleY: effectiveScaleY,
          rotation: wave.rotation + deltas.rotationAddDeg,
          opacity: Math.min(1, wave.opacity + deltas.opacityAdd),
          zIndex: this.stackIndexForLayer(layers, wave.id),
        },
        this.spectrum
          ? { sampleRate: this.spectrum.sampleRate, fftSize: this.spectrum.fftSize }
          : null,
        settings.sensitivity,
      )

      if (this.layerSelectionEnabled) {
        this.applyWaveformInteractivity(wave.id, renderer)
      }
    }
  }

  private updateStereoTraceLayers(ctx: PixiCompositorContext) {
    const { settings, audio, elapsed, size } = ctx
    const layers = settings.layers ?? []
    const mix = settings.intensity * audio.intensity
    const view = pixelView(size)
    const left = this.waveformDataL ?? this.waveformData
    const right = this.waveformDataR ?? this.waveformDataL ?? this.waveformData

    for (const layer of layers) {
      if (layer.type !== 'stereoTrace' || !layer.visible) continue
      const trace = layer as StereoTraceLayer
      const renderer = this.stereoTraceLayers.get(trace.id)
      if (!renderer) continue

      const deltas = computeLayerModulationDeltas(
        trace,
        audio,
        elapsed,
        mix,
        view.width,
        view.height,
        settings.frequencyBands ?? [],
        this.bandHitStore,
      )

      const preview = this.layerSelectionEnabled
        ? this.textTransform.getDragPreview(trace.id)
        : null
      const effectiveOffsetX = preview?.offsetX ?? trace.offsetX
      const effectiveOffsetY = preview?.offsetY ?? trace.offsetY
      const effectiveScale = preview?.scale ?? trace.scale
      const effectiveScaleX = preview?.scaleX ?? trace.scaleX ?? 1
      const effectiveScaleY = preview?.scaleY ?? trace.scaleY ?? 1

      const halfW = Math.max(1, view.width * 0.5)
      const halfH = Math.max(1, view.height * 0.5)

      renderer.update(
        trace,
        size,
        left,
        right,
        elapsed,
        {
          offsetX: effectiveOffsetX + deltas.offsetXAdd / halfW,
          offsetY: -effectiveOffsetY + deltas.offsetYAdd / halfH,
          scale: effectiveScale * deltas.scaleMul,
          scaleX: effectiveScaleX,
          scaleY: effectiveScaleY,
          rotation: trace.rotation + deltas.rotationAddDeg,
          opacity: Math.min(1, trace.opacity + deltas.opacityAdd),
          zIndex: this.stackIndexForLayer(layers, trace.id),
        },
      )

      if (this.layerSelectionEnabled) {
        this.applyStereoTraceInteractivity(trace.id, renderer)
      }
    }
  }

  private updateSnowLayers(ctx: PixiCompositorContext) {
    const { settings, audio, elapsed, size } = ctx
    const layers = settings.layers ?? []
    const mix = settings.intensity * audio.intensity
    const view = pixelView(size)

    for (const layer of layers) {
      if (layer.type !== 'snow' || !layer.visible) continue
      const snow = layer as SnowLayer
      const renderer = this.snowLayers.get(snow.id)
      if (!renderer) continue

      const deltas = computeLayerModulationDeltas(
        snow,
        audio,
        elapsed,
        mix,
        view.width,
        view.height,
        settings.frequencyBands ?? [],
        this.bandHitStore,
      )

      const preview = this.layerSelectionEnabled
        ? this.textTransform.getDragPreview(snow.id)
        : null
      const effectiveOffsetX = preview?.offsetX ?? snow.offsetX
      const effectiveOffsetY = preview?.offsetY ?? snow.offsetY
      const effectiveScale = preview?.scale ?? snow.scale
      const effectiveScaleX = preview?.scaleX ?? snow.scaleX ?? 1
      const effectiveScaleY = preview?.scaleY ?? snow.scaleY ?? 1

      const halfW = Math.max(1, view.width * 0.5)
      const halfH = Math.max(1, view.height * 0.5)

      renderer.update(
        snow,
        size,
        elapsed,
        {
          offsetX: effectiveOffsetX + deltas.offsetXAdd / halfW,
          offsetY: -effectiveOffsetY + deltas.offsetYAdd / halfH,
          scale: effectiveScale * deltas.scaleMul,
          scaleX: effectiveScaleX,
          scaleY: effectiveScaleY,
          rotation: snow.rotation + deltas.rotationAddDeg,
          opacity: Math.min(1, snow.opacity + deltas.opacityAdd),
          zIndex: this.stackIndexForLayer(layers, snow.id),
          density: clampSnowParam('density', snow.density),
          size: clampSnowParam('size', snow.size),
          speed: clampSnowParam('speed', snow.speed),
        },
      )

      if (this.layerSelectionEnabled) {
        this.applySnowInteractivity(snow.id, renderer)
      }
    }
  }

  private updateText3DLayers(ctx: PixiCompositorContext) {
    const { settings, audio, elapsed, size } = ctx
    const layers = settings.layers ?? []
    const mix = settings.intensity * audio.intensity
    const view = pixelView(size)

    for (const layer of layers) {
      const object3d = asObject3DLayer(layer)
      if (!object3d) continue
      const renderer = this.object3dLayers.get(object3d.id)
      if (!renderer) continue

      const deltas = computeLayerModulationDeltas(
        object3d,
        audio,
        elapsed,
        mix,
        view.width,
        view.height,
        settings.frequencyBands ?? [],
        this.bandHitStore,
      )

      const preview = this.layerSelectionEnabled
        ? this.textTransform.getDragPreview(object3d.id)
        : null
      const effectiveOffsetX = preview?.offsetX ?? object3d.offsetX
      const effectiveOffsetY = preview?.offsetY ?? object3d.offsetY
      const effectiveScale = preview?.scale ?? object3d.scale

      const halfW = Math.max(1, view.width * 0.5)
      const halfH = Math.max(1, view.height * 0.5)
      const emissiveBase =
        typeof object3d.optionValues.emissiveIntensity === 'number'
          ? object3d.optionValues.emissiveIntensity
          : 0

      const template = this.object3dTemplates.get(object3d.templateId) ?? null
      renderer.updateConfig(
        object3d,
        template,
        size,
        {
          offsetX: effectiveOffsetX + deltas.offsetXAdd / halfW,
          offsetY: effectiveOffsetY - deltas.offsetYAdd / halfH,
          scale: effectiveScale * deltas.scaleMul,
          rotationZDeg: object3d.rotationZ + deltas.rotationAddDeg,
          rotationXDeg: object3d.rotationX + deltas.rotationXAddDeg,
          rotationYDeg: object3d.rotationY + deltas.rotationYAddDeg,
          extrudeDepthMul: deltas.extrudeDepthMul,
          emissiveIntensity: emissiveBase + deltas.emissiveIntensityAdd,
          opacity: Math.min(1, object3d.opacity + deltas.opacityAdd),
          zIndex: this.stackIndexForLayer(layers, object3d.id),
        },
        {
          time: elapsed,
          audio: {
            bass: audio.bass,
            mids: audio.mids,
            treble: audio.treble,
            volume: audio.volume,
            kick: audio.kick,
            beat: audio.beat,
            energy: audio.energy,
          },
        },
      )

      if (this.layerSelectionEnabled) {
        this.applyText3DInteractivity(object3d.id, renderer)
      }
    }
  }

  private updateShaderLayers(ctx: PixiCompositorContext) {
    const { settings, audio, elapsed, size } = ctx
    const layers = settings.layers ?? []
    const mix = settings.intensity * audio.intensity
    const view = pixelView(size)

    for (const layer of layers) {
      if (layer.type !== 'shader') continue
      const shaderLayer = layer as ShaderLayer
      const renderer = this.shaderLayers.get(shaderLayer.id)
      if (!renderer) continue

      const deltas = computeLayerModulationDeltas(
        shaderLayer,
        audio,
        elapsed,
        mix,
        view.width,
        view.height,
        settings.frequencyBands ?? [],
        this.bandHitStore,
      )

      const preview = this.layerSelectionEnabled
        ? this.textTransform.getDragPreview(shaderLayer.id)
        : null
      const effectiveOffsetX = preview?.offsetX ?? shaderLayer.offsetX
      const effectiveOffsetY = preview?.offsetY ?? shaderLayer.offsetY
      const effectiveScale = preview?.scale ?? shaderLayer.scale

      const halfW = Math.max(1, view.width * 0.5)
      const halfH = Math.max(1, view.height * 0.5)
      const preset = this.shaderPresets.get(shaderLayer.presetId) ?? null

      const effectiveLayer: ShaderLayer = {
        ...shaderLayer,
        offsetX: effectiveOffsetX + deltas.offsetXAdd / halfW,
        offsetY: effectiveOffsetY - deltas.offsetYAdd / halfH,
        scale: effectiveScale * deltas.scaleMul,
        rotation: shaderLayer.rotation + deltas.rotationAddDeg,
        opacity: Math.min(1, shaderLayer.opacity + deltas.opacityAdd),
        uniformValues: resolveShaderUniformValues(
          shaderLayer,
          preset,
          audio,
          mix,
          settings.frequencyBands ?? [],
          this.bandHitStore,
          deltas.intensityAdd,
        ),
      }

      renderer.update(
        effectiveLayer,
        preset,
        size,
        elapsed,
        this.stackIndexForLayer(layers, shaderLayer.id),
        audio,
        mix,
      )

      if (this.layerSelectionEnabled) {
        this.applyShaderLayerInteractivity(shaderLayer.id, renderer)
      }
    }
  }

  update(ctx: PixiCompositorContext, dt: number) {
    if (this.disposed) return
    this.lastCtx = ctx
    const audioTime = ctx.audio.time
    this.audioSeemsPlaying = Math.abs(audioTime - this.lastAudioTime) > 0.0005
    this.lastAudioTime = audioTime

    const layers = ctx.settings.layers ?? []
    const structSig = this.layerStructureSignatureOf(layers)
    const vpKey = `${ctx.size.width}x${ctx.size.height}`

    if (structSig !== this.layerStructureSignature) {
      this.layerStructureSignature = structSig
      this.reconcileLayers(layers, ctx)
      this.applyAllLayerVisuals(ctx)
    } else if (vpKey !== this.viewportKey) {
      this.viewportKey = vpKey
      this.refitAllLayers(ctx)
      this.applyAllLayerVisuals(ctx)
    } else {
      this.applyAllLayerVisuals(ctx)
    }

    this.applyLayerModulations(ctx)
    this.updateCircularBarsLayers(ctx, dt)
    this.updateWaveformLayers(ctx)
    this.updateStereoTraceLayers(ctx)
    this.updateSnowLayers(ctx)
    this.updateText3DLayers(ctx)
    this.updateShaderLayers(ctx)
    try {
      if (ctx.settings.circularSpectrum?.enabled) {
        this.legacyCircularSpectrum.update(
          ctx.settings,
          ctx.size,
          ctx.elapsed,
          dt,
          this.spectrum?.data ?? null,
          ctx.audio,
          undefined,
          this.spectrum
            ? { sampleRate: this.spectrum.sampleRate, fftSize: this.spectrum.fftSize }
            : null,
        )
      }
    } catch {
      /* spectrum must not stop layer compositing */
    }
    try {
      this.updateSelectionOverlay(ctx)
    } catch {
      /* selection overlay teardown race */
    }
  }

  private layerStructureSignatureOf(layers: VisualizerLayer[]) {
    return layers
      .map((l) => {
        if (l.type === 'image') {
          const img = l as ImageLayer
          return `${l.id}:image:${l.visible}:${img.imageUrl ?? ''}`
        }
        if (l.type === 'video') {
          const video = l as VideoLayer
          return `${l.id}:video:${l.visible}:${video.videoUrl ?? ''}`
        }
        if (l.type === 'timer') {
          return `${l.id}:timer:${l.visible}`
        }
        if (l.type === 'specific') {
          return `${l.id}:specific:${l.visible}`
        }
        if (l.type === 'circularBars') {
          return `${l.id}:circularBars:${l.visible}`
        }
        if (l.type === 'waveform') {
          return `${l.id}:waveform:${l.visible}`
        }
        if (l.type === 'stereoTrace') {
          return `${l.id}:stereoTrace:${l.visible}`
        }
        if (l.type === 'snow') {
          return `${l.id}:snow:${l.visible}`
        }
        if (l.type === 'color') {
          return `${l.id}:color:${l.visible}`
        }
        if (l.type === 'shape') {
          return `${l.id}:shape:${l.visible}`
        }
        if (l.type === 'text3d' || l.type === 'object3d') {
          return `${l.id}:${l.type}:${l.visible}`
        }
        if (l.type === 'shader') {
          const shader = l as ShaderLayer
          return `${l.id}:shader:${l.visible}:${shader.presetId}`
        }
        return `${l.id}:text:${l.visible}`
      })
      .join('|')
  }

  onResize(size: EngineSize) {
    if (!this.lastCtx) return
    this.lastCtx = { ...this.lastCtx, size }
    this.viewportKey = `${size.width}x${size.height}`
    this.refitAllLayers(this.lastCtx)
    this.applyAllLayerVisuals(this.lastCtx)
    this.updateSelectionOverlay(this.lastCtx)
  }

  onSettingsChange(settings: VisualizerSettings, ctx?: PixiCompositorContext) {
    const nextCtx: PixiCompositorContext = ctx ?? {
      settings,
      audio: this.lastCtx?.audio ?? {
        volume: 0,
        bass: 0,
        mids: 0,
        treble: 0,
        kick: 0,
        kickHit: false,
        snare: 0,
        snareHit: false,
        hihat: 0,
        vocals: 0,
        beat: 0,
        energy: 0,
        mood: 0,
        rms: 0,
        beatPulse: 0,
        intensity: 0,
        transient: 0,
        envelopes: { bass: 0, mids: 0, treble: 0, master: 0 },
        time: 0,
        bpmEstimate: 120,
        barPhase: 0,
      },
      size: this.lastCtx?.size ?? { width: 1, height: 1 },
      elapsed: this.lastCtx?.elapsed ?? 0,
    }
    this.lastCtx = { ...nextCtx, settings }
    this.syncLayers(settings.layers ?? [], this.lastCtx)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.pendingLoads.clear()
    for (const id of [...this.layerSprites.keys()]) {
      this.disposeLayerEntry(id)
    }
    for (const entry of this.circularBarsLayers.values()) {
      entry.dispose()
    }
    this.circularBarsLayers.clear()
    for (const entry of this.waveformLayers.values()) {
      entry.dispose()
    }
    this.waveformLayers.clear()
    for (const entry of this.stereoTraceLayers.values()) {
      entry.dispose()
    }
    this.stereoTraceLayers.clear()
    for (const entry of this.snowLayers.values()) {
      entry.dispose()
    }
    this.snowLayers.clear()
    for (const entry of this.object3dLayers.values()) {
      entry.dispose()
    }
    this.object3dLayers.clear()
    for (const entry of this.shaderLayers.values()) {
      entry.dispose()
    }
    this.shaderLayers.clear()
    this.legacyCircularSpectrum.dispose()
    try {
      this.textTransform.dispose()
    } catch {
      /* overlay may already be destroyed */
    }
  }
}
