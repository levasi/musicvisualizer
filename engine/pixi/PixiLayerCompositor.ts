import { Container, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js'
import type { CircularBarsLayer, ColorLayer, ImageLayer, Object3DLayer, ShaderLayer, ShapeLayer, TextLayer, TimerLayer, TextLikeLayer, VideoLayer, VisualizerLayer } from '~/types/layers'
import { normalizeCircularBarsStyle, textLayerContentKey, timerLayerContentKey } from '~/types/layers'
import type { Object3DTemplate } from '~/types/object3dTemplate'
import type { ShaderPreset } from '~/types/shaderPreset'
import type { EngineSize } from '~/engine/types'
import type { CircularSpectrumSettings, VisualizerSettings } from '~/types/visualizer'
import { DEFAULT_CIRCULAR_SPECTRUM } from '~/types/visualizer'
import { clampSpectrumBandPass } from '~/features/audio/frequencySpectrum'
import { createTextLayerCanvas } from '~/utils/createTextLayerCanvas'
import { colorLayerContentKey, createColorLayerCanvas } from '~/utils/createColorLayerCanvas'
import { shapeLayerContentKey, createShapeLayerCanvas, shapeRasterScale } from '~/utils/createShapeLayerCanvas'
import { formatTrackTime } from '~/utils/formatTrackTime'
import { loadPixiImageSource } from '~/utils/loadPixiImageSource'
import { loadPixiVideoSource } from '~/utils/loadPixiVideoSource'
import { OfflineVideoFrames } from '~/engine/pixi/offlineVideoFrames'
import { getActiveExportLog } from '~/features/export/exportLog'
import { applyAnimatedParams, computeLayerModulationDeltas } from '~/layers/shared/layerParamModulation'
import { resolveSelectedLayerIds } from '~/layers/shared/layerSelection'
import { isAdvancedLayerBlendMode, resolveLayerBlendMode } from '~/layers/shared/blendModes'
import { resolveShaderUniformValues } from '~/utils/shaderUniformModulation'
import {
  SpectrumBandHitTrackerStore,
  type SpectrumBandPulses,
  type SpectrumDriveSnapshot,
} from '~/features/audio/spectrumBandHits'
import {
  PixiTextLayerTransform,
  unionSelectionBounds,
  type LayerTransformPatch,
  type SelectableLayerTransform,
  type SelectionBounds,
} from '~/engine/pixi/PixiTextLayerTransform'
import { PixiCircularSpectrum } from '@/layers/circularBars/Renderer'
import type { LayerSpriteEntry, PixiCompositorContext } from '~/engine/pixi/compositorTypes'
import {
  applySpriteTransform,
  fitColorLayer,
  fitImageLayer,
  fitShapeLayer,
  fitTextLayer,
  fitVideoLayer,
  getSpriteSelectionBounds,
} from '~/engine/pixi/spriteLayerLayout'
import { layerStructureSignature } from '~/engine/pixi/layerStructureSignature'
import { getLayerRendererFactory } from '@/layers/renderRegistry'
import type { LayerRenderer } from '@/layers/shared/contracts'
import type { LayerType } from '@/layers/shared/base'
import type { PixiObject3DRenderer } from '@/layers/object3d/Renderer'

type Object3DModule = typeof import('@/layers/object3d/Renderer')
let object3dModule: Object3DModule | null = null
let object3dModuleLoad: Promise<Object3DModule> | null = null

/** three.js is large; only projects that actually have 3D layers download it. */
function loadObject3DModule(): Promise<Object3DModule> {
  object3dModuleLoad ??= import('@/layers/object3d/Renderer')
    .then((mod) => (object3dModule = mod))
    .catch((err: unknown) => {
      // Let the next render retry instead of caching a failed chunk download forever.
      object3dModuleLoad = null
      throw err
    })
  return object3dModuleLoad
}
import { PixiShaderLayerRenderer } from '@/layers/shader/Renderer'
import { asObject3DLayer, isObject3DLike, pixelView } from '~/engine/pixi/pixiLayerHelpers'
import {
  createImageLayerFilterBundle,
  destroyImageLayerFilterBundle,
  syncImageLayerSpriteFilters,
} from '~/engine/pixi/imageLayerFilters'

export type { PixiCompositorContext }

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
  private renderResolution = 1
  private spectrum: SpectrumDriveSnapshot | null = null
  /**
   * When `spectrum` arrived. Hits are timed by this, not by paint time: extra paints
   * (pointer drags) reuse the same spectrum, and timing them by the clock would divide
   * the next real energy change by a tiny step and fire spurious hits.
   */
  private spectrumAt = 0
  private waveformData: Uint8Array | null = null
  private waveformDataL: Uint8Array | null = null
  private waveformDataR: Uint8Array | null = null
  private readonly bandHitStore = new SpectrumBandHitTrackerStore()
  /** Pre-computed band pulses for the frame being rendered (export); null = detect live. */
  private bakedBandPulses: SpectrumBandPulses | null = null
  private readonly legacyCircularSpectrum: PixiCircularSpectrum
  private readonly circularBarsLayers = new Map<string, PixiCircularSpectrum>()
  private readonly customLayers = new Map<string, LayerRenderer>()
  private readonly customLayerTypes = new Map<string, LayerType>()
  private readonly object3dLayers = new Map<string, PixiObject3DRenderer>()
  private readonly shaderLayers = new Map<string, PixiShaderLayerRenderer>()
  private shaderPresets = new Map<string, ShaderPreset>()
  private object3dTemplates = new Map<string, Object3DTemplate>()
  private layerSelectionEnabled = false
  private onLayerSelect?: (layerId: string | null, options?: { additive?: boolean }) => void
  private onLayerTransform?: (layerId: string, patch: LayerTransformPatch) => void
  private disposed = false
  private lastAudioTime = 0
  private audioSeemsPlaying = false
  /**
   * Offline export: videos never play on their own. Each frame seeks them to the exact
   * timeline time first (seekVideosForFrame), so renders can run faster or slower than real time.
   */
  private offlineVideo = false
  /** Export log counters for video layers that fell back to <video> seeking, by layer id. */
  private readonly seekFallbackStats = new Map<string, { seeks: number; ms: number; maxMs: number }>()
  private advancedBlendInUse = false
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
        const custom = this.customLayers.get(layerId)
        if (custom) {
          const bounds = custom.getBoundsRect()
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

  /** Renderer pixel density; shape textures are drawn at this resolution. */
  setRenderResolution(resolution: number) {
    this.renderResolution = resolution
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
      return getSpriteSelectionBounds(spriteEntry, ctx)
    }

    const renderer = this.circularBarsLayers.get(layerId)
    if (renderer) {
      const bounds = renderer.getBoundsRect()
      if (bounds.width <= 0 || bounds.height <= 0) return null
      return bounds
    }

    const custom = this.customLayers.get(layerId)
    if (custom) {
      const bounds = custom.getBoundsRect()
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
    this.onLayerTransform = enabled ? onTransform : undefined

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
    for (const [layerId, renderer] of this.customLayers) {
      this.applyCustomLayerInteractivity(layerId, renderer)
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
    for (const [layerId, renderer] of this.customLayers) {
      this.applyCustomLayerInteractivity(layerId, renderer)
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

  /** Deselect when the user clicks the canvas background (not a layer / selection UI). */
  onStagePointerDown(event: FederatedPointerEvent) {
    if (!this.layerSelectionEnabled || !this.lastCtx) return
    if (event.button !== 0) return
    if (resolveSelectedLayerIds(this.lastCtx.settings).length === 0) return
    if (this.isSelectionPointerTarget(event.target as Container)) return
    this.deselectLayer()
  }

  private isLayerLocked(layerId: string): boolean {
    return this.lastCtx?.settings.layers?.find((l) => l.id === layerId)?.locked === true
  }

  private isSelectionPointerTarget(node: Container | null): boolean {
    if (!node) return false

    let current: Container | null = node
    while (current && current !== this.root.parent) {
      for (const entry of this.layerSprites.values()) {
        if (current === entry.sprite) {
          // Locked layers are click-through; don't treat them as selection chrome.
          return !this.isLayerLocked(entry.layerId)
        }
      }
      for (const [layerId, renderer] of this.circularBarsLayers) {
        if (renderer.containsTarget(current)) return !this.isLayerLocked(layerId)
      }
      for (const [layerId, renderer] of this.customLayers) {
        if (renderer.containsTarget(current)) return !this.isLayerLocked(layerId)
      }
      for (const [layerId, renderer] of this.object3dLayers) {
        if (renderer.containsTarget(current)) return !this.isLayerLocked(layerId)
      }
      for (const [layerId, renderer] of this.shaderLayers) {
        if (renderer.containsTarget(current)) return !this.isLayerLocked(layerId)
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
      || layer.type === 'discoLights'
      || layer.type === 'mist'
      || layer.type === 'mist3d'
      || layer.type === 'lights3d'
      || layer.type === 'stars'
      || layer.type === 'spectrogram'
      || layer.type === 'cassette'
      || layer.type === 'color'
      || layer.type === 'shape'
      || layer.type === 'object3d'
      || layer.type === 'shader'
    ) {
      return layer
    }
    return null
  }

  setBakedBandPulses(pulses: SpectrumBandPulses | null) {
    this.bakedBandPulses = pulses
  }

  setFrequencyData(data: Uint8Array, sampleRate = 44100, fftSize = 2048) {
    this.spectrum = { data, sampleRate, fftSize }
    this.spectrumAt = performance.now()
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
    const structSig = layerStructureSignature(layers)
    if (structSig !== this.layerStructureSignature) {
      this.layerStructureSignature = structSig
      this.reconcileLayers(layers, ctx)
    }
    this.applyAllLayerVisuals(ctx)
    this.applyLayerBlendModes(layers)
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
    if (entry.offlineFrames) {
      void entry.offlineFrames.then((frames) => frames?.dispose())
      entry.offlineFrames = undefined
    }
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
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    const locked = layer?.locked === true

    // Locked layers skip hit-testing so clicks reach layers underneath.
    if (this.layerSelectionEnabled && !locked) {
      if (!entry.pointerDownHandler) {
        entry.pointerDownHandler = (event: FederatedPointerEvent) => {
          this.onSelectableLayerPointerDown(layerId, event)
        }
        sprite.on('pointerdown', entry.pointerDownHandler)
      }
      sprite.eventMode = 'static'
      const selectedIds = this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : []
      sprite.cursor = !selectedIds.includes(layerId) ? 'pointer' : 'move'
      return
    }

    if (entry.pointerDownHandler) {
      sprite.off('pointerdown', entry.pointerDownHandler)
      entry.pointerDownHandler = undefined
    }
    sprite.eventMode = 'none'
    sprite.cursor = 'default'
  }

  private onSelectableLayerPointerDown(layerId: string, event: FederatedPointerEvent) {
    if (event.button !== 0) return
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    // Safety net: locked layers should already be non-interactive.
    if (layer?.locked === true) return
    this.textTransform.onLayerPointerDown(layerId, event)
  }

  private applyCircularBarsInteractivity(layerId: string, renderer: PixiCircularSpectrum) {
    const selectedIds = this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : []
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    const locked = layer?.locked === true
    if (!this.layerSelectionEnabled || locked) {
      renderer.setSelectionInteractivity(false, false)
      return
    }

    renderer.setSelectionInteractivity(true, selectedIds.includes(layerId), (event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    })
  }

  private applyCustomLayerInteractivity(layerId: string, renderer: LayerRenderer) {
    renderer.setInvalidateHandler?.(() => this.onInvalidate?.())
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    const locked = layer?.locked === true
    if (!this.layerSelectionEnabled || locked) {
      renderer.setPointerDownHandler(null)
      renderer.setLabelTransformHandler?.(null)
      return
    }
    renderer.setPointerDownHandler((event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    })
    renderer.setLabelTransformHandler?.((patch) => {
      this.onLayerTransform?.(layerId, patch)
    })
  }

  private applyText3DInteractivity(layerId: string, renderer: PixiObject3DRenderer) {
    const selectedIds = this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : []
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    const locked = layer?.locked === true
    if (!this.layerSelectionEnabled || locked) {
      renderer.setSelectionInteractivity(false, false)
      return
    }

    renderer.setSelectionInteractivity(true, selectedIds.includes(layerId), (event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    })
  }

  private applyShaderLayerInteractivity(layerId: string, renderer: PixiShaderLayerRenderer) {
    const selectedIds = this.lastCtx ? resolveSelectedLayerIds(this.lastCtx.settings) : []
    const layer = this.lastCtx?.settings.layers?.find((l) => l.id === layerId)
    const locked = layer?.locked === true
    if (!this.layerSelectionEnabled || locked) {
      renderer.setSelectionInteractivity(false, false)
      return
    }

    renderer.setSelectionInteractivity(true, selectedIds.includes(layerId), (event) => {
      this.onSelectableLayerPointerDown(layerId, event)
    })
  }

  private updateSelectionOverlay(ctx: PixiCompositorContext) {
    if (!this.layerSelectionEnabled) {
      this.textTransform.updateOverlay(null)
      return
    }

    // Keep sprite hit-testing in sync with lock state even when nothing is selected.
    for (const entry of this.layerSprites.values()) {
      this.applySpriteInteractivity(entry)
    }

    const selectedIds = resolveSelectedLayerIds(ctx.settings)
    if (selectedIds.length === 0) {
      this.textTransform.updateOverlay(null)
      return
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
    if (layer.type === 'discoLights') return true
    if (layer.type === 'mist') return true
    if (layer.type === 'mist3d') return true
    if (layer.type === 'lights3d') return true
    if (layer.type === 'stars') return true
    if (layer.type === 'spectrogram') return true
    if (layer.type === 'cassette') return true
    if (layer.type === 'image') return !!(layer as ImageLayer).imageUrl
    if (layer.type === 'video') return !!(layer as VideoLayer).videoUrl
    if (layer.type === 'text') return !!(layer as TextLayer).text.trim()
    if (layer.type === 'timer') return true
    if (layer.type === 'color') return true
    if (layer.type === 'shape') return true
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
        if (!object3dModule) {
          // Tracked so ready()/export waits for it; redraw once three.js has arrived.
          if (!this.pendingLoads.has(layer.id)) {
            this.trackPendingLoad(
              layer.id,
              loadObject3DModule()
                .then(() => {
                  // Layers are only rebuilt when their structure changes; force it once so the
                  // skipped 3D layers get created on the next paint.
                  this.layerStructureSignature = ''
                  this.onInvalidate?.()
                })
                .catch(() => {}),
            )
          }
          continue
        }
        const renderer = new object3dModule.PixiObject3DRenderer(this.root)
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
        || layer.type === 'discoLights'
        || layer.type === 'mist'
        || layer.type === 'mist3d'
        || layer.type === 'lights3d'
        || layer.type === 'stars'
        || layer.type === 'spectrogram'
        || layer.type === 'cassette'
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
        const key = shapeLayerContentKey(shape, ctx.size.width, ctx.size.height, shapeRasterScale(shape, this.renderResolution))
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
    this.reconcileCustomLayers(layers)
    this.reconcileText3DLayers(layers)
    this.reconcileShaderLayers(layers)
  }

  private reconcileCustomLayers(layers: VisualizerLayer[]) {
    for (const id of [...this.customLayers.keys()]) {
      const layer = layers.find((entry) => entry.id === id)
      const factory = layer?.visible
        ? getLayerRendererFactory(layer.type)
        : undefined
      const typeChanged = layer != null && this.customLayerTypes.get(id) !== layer.type
      if (!layer || !layer.visible || !factory || typeChanged) {
        this.customLayers.get(id)?.dispose()
        this.customLayers.delete(id)
        this.customLayerTypes.delete(id)
      }
    }

    for (const layer of layers) {
      if (!layer.visible) continue
      const factory = getLayerRendererFactory(layer.type)
      if (!factory) continue
      if (!this.customLayers.has(layer.id)) {
        const renderer = factory(this.root)
        renderer.setInvalidateHandler?.(() => this.onInvalidate?.())
        const ready = renderer.whenReady?.()
        if (ready) this.trackPendingLoad(layer.id, ready)
        this.customLayers.set(layer.id, renderer)
        this.customLayerTypes.set(layer.id, layer.type)
        if (this.layerSelectionEnabled) {
          this.applyCustomLayerInteractivity(layer.id, renderer)
        }
      }
    }
  }

  private applyColorTexture(layerId: string, layer: ColorLayer, ctx: PixiCompositorContext) {
    const entry = this.layerSprites.get(layerId)
    if (!entry) return

    const key = colorLayerContentKey(layer, ctx.size.width, ctx.size.height)
    if (entry.contentKey === key && entry.texture) return

    entry.contentKey = key
    if (entry.texture) this.releaseEntryTexture(entry)

    const { canvas, width, height, pad } = createColorLayerCanvas({
      layer,
      viewportWidth: ctx.size.width,
      viewportHeight: ctx.size.height,
    })

    const texture = Texture.from(canvas)
    entry.texture = texture
    entry.sprite.texture = texture
    entry.sourceWidth = width
    entry.sourceHeight = height
    entry.contentPad = pad
    fitColorLayer(this.layerSelectionEnabled, entry, layer, ctx)
  }

  private applyShapeTexture(layerId: string, layer: ShapeLayer, ctx: PixiCompositorContext) {
    const entry = this.layerSprites.get(layerId)
    if (!entry) return

    const key = shapeLayerContentKey(layer, ctx.size.width, ctx.size.height, shapeRasterScale(layer, this.renderResolution))
    if (entry.contentKey === key && entry.texture) return

    entry.contentKey = key
    if (entry.texture) this.releaseEntryTexture(entry)

    const { canvas, width, height } = createShapeLayerCanvas({
      layer,
      viewportWidth: ctx.size.width,
      viewportHeight: ctx.size.height,
      rasterScale: shapeRasterScale(layer, this.renderResolution),
    })

    const texture = Texture.from(canvas)
    entry.texture = texture
    entry.sprite.texture = texture
    entry.sourceWidth = width
    entry.sourceHeight = height
    fitShapeLayer(this.layerSelectionEnabled, entry, layer, ctx)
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
          fitImageLayer(this.layerSelectionEnabled, entry, layer, ctxNow)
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
        fitVideoLayer(this.layerSelectionEnabled, entry, live, ctxNow)
        this.syncVideoPlayback(entry, live, ctxNow.audio.time)
      }
      this.onInvalidate?.()
    } catch {
      if (entry.contentKey === url) entry.contentKey = null
    }
  }

  /** Enable frame-accurate video for offline export (see `offlineVideo`). */
  setOfflineVideo(enabled: boolean) {
    this.offlineVideo = enabled
    if (!enabled) return
    for (const entry of this.layerSprites.values()) {
      if (entry.video && !entry.video.paused) entry.video.pause()
    }
  }

  hasVideoLayers(): boolean {
    for (const entry of this.layerSprites.values()) {
      if (entry.video) return true
    }
    return false
  }

  /**
   * Offline export: seek every video layer to its frame at `timeSec` and resolve once the
   * decoded frame is in its texture. Layers that don't sync to audio follow the timeline too,
   * since an export has no wall clock for them to play against.
   */
  async seekVideosForFrame(timeSec: number): Promise<void> {
    const layers = this.lastCtx?.settings.layers ?? []
    const seeks: Promise<void>[] = []
    for (const entry of this.layerSprites.values()) {
      const video = entry.video
      if (!video) continue
      const layer = layers.find((l) => l.id === entry.layerId) as VideoLayer | undefined
      if (!layer || layer.type !== 'video' || !layer.visible) continue
      if (!video.paused) video.pause()
      const target = videoTargetTime(video, layer, timeSec)
      entry.offlineFrames ??= OfflineVideoFrames.create(video.currentSrc || video.src, layer.id)
      const framesPromise = entry.offlineFrames
      seeks.push(
        framesPromise.then(async (frames) => {
          // The layer's video may have been swapped or removed while the decoder was opening.
          if (entry.video !== video || entry.offlineFrames !== framesPromise) return
          if (frames) {
            if (entry.sprite.texture !== frames.texture) entry.sprite.texture = frames.texture
            await frames.showFrameAt(target)
            return
          }
          // Codec WebCodecs can't decode: fall back to seeking the <video> element (slower).
          if (Math.abs(video.currentTime - target) < 1e-4 && !video.seeking) return
          const seekStartedAt = performance.now()
          await seekVideo(video, target)
          entry.texture?.source.update()
          this.recordSeekFallback(layer.id, performance.now() - seekStartedAt)
        }),
      )
    }
    if (seeks.length) await Promise.all(seeks)
  }

  private recordSeekFallback(layerId: string, ms: number) {
    let stats = this.seekFallbackStats.get(layerId)
    if (!stats) {
      const created = { seeks: 0, ms: 0, maxMs: 0 }
      stats = created
      this.seekFallbackStats.set(layerId, created)
      getActiveExportLog()?.addSummary(`video ${layerId}`, () => ({
        mode: 'seek-fallback',
        seeks: created.seeks,
        totalMs: Math.round(created.ms),
        maxMs: Math.round(created.maxMs),
        avgMs: Number((created.ms / Math.max(1, created.seeks)).toFixed(2)),
      }))
    }
    stats.seeks++
    stats.ms += ms
    if (ms > stats.maxMs) stats.maxMs = ms
  }

  private syncVideoPlayback(entry: LayerSpriteEntry, layer: VideoLayer, audioTime: number) {
    const video = entry.video
    if (!video) return

    video.muted = layer.muted
    video.defaultMuted = layer.muted
    video.loop = layer.loop

    if (this.offlineVideo) {
      if (!video.paused) video.pause()
      return
    }

    const targetTime = videoTargetTime(video, layer, audioTime)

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
    fitTextLayer(this.layerSelectionEnabled, entry, layer, ctx)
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
    fitTextLayer(this.layerSelectionEnabled, entry, layer, ctx)
  }

  private refitAllLayers(ctx: PixiCompositorContext) {
    for (const [layerId, entry] of this.layerSprites) {
      const layer = ctx.settings.layers?.find((l) => l.id === layerId)
      if (!layer || !entry.texture) continue
      if (layer.type === 'image') {
        fitImageLayer(this.layerSelectionEnabled, entry, layer as ImageLayer, ctx)
      } else if (layer.type === 'video') {
        fitVideoLayer(this.layerSelectionEnabled, entry, layer as VideoLayer, ctx)
      } else if (layer.type === 'text') {
        fitTextLayer(this.layerSelectionEnabled, entry, layer as TextLayer, ctx)
      } else if (layer.type === 'timer') {
        fitTextLayer(this.layerSelectionEnabled, entry, layer as TimerLayer, ctx)
      } else if (layer.type === 'color') {
        fitColorLayer(this.layerSelectionEnabled, entry, layer as ColorLayer, ctx)
      } else if (layer.type === 'shape') {
        fitShapeLayer(this.layerSelectionEnabled, entry, layer as ShapeLayer, ctx)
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
          fitImageLayer(this.layerSelectionEnabled, entry, effective, ctx)
        } else {
          applySpriteTransform(this.layerSelectionEnabled, entry, effective, ctx, effective.flipH, effective.flipV, effective.tint || '#ffffff')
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
          fitVideoLayer(this.layerSelectionEnabled, entry, effective, ctx)
        } else {
          applySpriteTransform(this.layerSelectionEnabled, entry, effective, ctx, effective.flipH, effective.flipV, effective.tint || '#ffffff')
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
          fitTextLayer(this.layerSelectionEnabled, entry, effective, ctx)
        }
      } else if (layer.type === 'timer') {
        const timer = layer as TimerLayer
        const preview = this.textTransform.getDragPreview(layer.id)
        const effective = preview ? { ...timer, ...preview } : timer
        const key = timerLayerContentKey(effective, ctx.audio.time)
        if (entry.contentKey !== key || !entry.texture) {
          this.applyTimerTexture(layer.id, effective, ctx)
        } else {
          fitTextLayer(this.layerSelectionEnabled, entry, effective, ctx)
        }
      } else if (layer.type === 'color') {
        const color = layer as ColorLayer
        const preview = this.textTransform.getDragPreview(layer.id)
        const effective = preview ? { ...color, ...preview } : color
        const key = colorLayerContentKey(effective, ctx.size.width, ctx.size.height)
        if (entry.contentKey !== key || !entry.texture) {
          this.applyColorTexture(layer.id, effective, ctx)
        } else {
          fitColorLayer(this.layerSelectionEnabled, entry, effective, ctx)
        }
      } else if (layer.type === 'shape') {
        const shape = layer as ShapeLayer
        const preview = this.textTransform.getDragPreview(layer.id)
        const effective = preview ? { ...shape, ...preview } : shape
        const key = shapeLayerContentKey(effective, ctx.size.width, ctx.size.height, shapeRasterScale(effective, this.renderResolution))
        if (entry.contentKey !== key || !entry.texture) {
          this.applyShapeTexture(layer.id, effective, ctx)
        } else {
          fitShapeLayer(this.layerSelectionEnabled, entry, effective, ctx)
        }
      }
    }
  }

  private applyLayerModulations(ctx: PixiCompositorContext) {
    const { audio, settings, elapsed } = ctx
    const bands = settings.frequencyBands ?? []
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
        settings.projectBpm ?? 0,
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

      applySpriteTransform(this.layerSelectionEnabled, 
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
        settings.projectBpm ?? 0,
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
          rotation: (preview?.rotation ?? bars.rotation) + deltas.rotationAddDeg,
          opacity: Math.min(1, bars.opacity + deltas.opacityAdd),
          zIndex: this.stackIndexForLayer(layers, bars.id),
        },
      )

      if (this.layerSelectionEnabled) {
        this.applyCircularBarsInteractivity(bars.id, renderer)
      }
    }
  }

  private updateCustomLayers(ctx: PixiCompositorContext, dt: number) {
    const { settings, audio, elapsed, size } = ctx
    const layers = settings.layers ?? []
    const mix = settings.intensity * audio.intensity
    const view = pixelView(size)
    const halfW = Math.max(1, view.width * 0.5)
    const halfH = Math.max(1, view.height * 0.5)
    const audioBus = {
      frequencyData: this.spectrum?.data ?? null,
      waveformData: this.waveformData,
      waveformDataL: this.waveformDataL,
      waveformDataR: this.waveformDataR,
      analysis: audio,
      sensitivity: settings.sensitivity,
      sampleRate: this.spectrum?.sampleRate ?? 0,
      fftSize: this.spectrum?.fftSize ?? 0,
    }

    for (const layer of layers) {
      if (!layer.visible) continue
      if (!getLayerRendererFactory(layer.type)) continue
      const renderer = this.customLayers.get(layer.id)
      if (!renderer) continue

      const deltas = computeLayerModulationDeltas(
        layer,
        audio,
        elapsed,
        mix,
        view.width,
        view.height,
        settings.frequencyBands ?? [],
        this.bandHitStore,
        settings.projectBpm ?? 0,
      )

      const transformLayer = layer as VisualizerLayer & {
        offsetX: number
        offsetY: number
        scale: number
        scaleX?: number
        scaleY?: number
        rotation: number
        opacity: number
      }

      const preview = this.layerSelectionEnabled
        ? this.textTransform.getDragPreview(layer.id)
        : null
      const effectiveOffsetX = preview?.offsetX ?? transformLayer.offsetX
      const effectiveOffsetY = preview?.offsetY ?? transformLayer.offsetY
      const effectiveScale = preview?.scale ?? transformLayer.scale
      const effectiveScaleX = preview?.scaleX ?? transformLayer.scaleX ?? 1
      const effectiveScaleY = preview?.scaleY ?? transformLayer.scaleY ?? 1

      // Layer offsetY is up-positive in editor space; Pixi Y grows down.
      renderer.update({
        layer,
        size: { width: size.width, height: size.height },
        elapsed,
        dt,
        transform: {
          offsetX: effectiveOffsetX + deltas.offsetXAdd / halfW,
          offsetY: -effectiveOffsetY + deltas.offsetYAdd / halfH,
          scale: effectiveScale * deltas.scaleMul,
          scaleX: effectiveScaleX,
          scaleY: effectiveScaleY,
          rotation: (preview?.rotation ?? transformLayer.rotation) + deltas.rotationAddDeg,
          opacity: Math.min(1, transformLayer.opacity + deltas.opacityAdd),
          zIndex: this.stackIndexForLayer(layers, layer.id),
          intensityAdd: deltas.intensityAdd,
        },
        audio: audioBus,
        settings,
      })

      if (this.layerSelectionEnabled) {
        this.applyCustomLayerInteractivity(layer.id, renderer)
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
        settings.projectBpm ?? 0,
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
          rotationZDeg: (preview?.rotationZ ?? object3d.rotationZ) + deltas.rotationAddDeg,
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
        settings.projectBpm ?? 0,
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
        rotation: (preview?.rotation ?? shaderLayer.rotation) + deltas.rotationAddDeg,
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

  /** Per-frame ctx whose layers carry animated range-param values (`animate: true`). */
  private withAnimatedParams(ctx: PixiCompositorContext): PixiCompositorContext {
    const { audio, settings, elapsed } = ctx
    const bands = settings.frequencyBands ?? []
    if (this.bakedBandPulses) {
      this.bandHitStore.applyBakedPulses(bands, this.bakedBandPulses)
    } else {
      this.bandHitStore.update(bands, this.spectrum, this.spectrumAt)
    }
    const source = settings.layers ?? []
    const mix = settings.intensity * audio.intensity
    const layers = source.map((layer) =>
      applyAnimatedParams(layer, audio, elapsed, mix, bands, this.bandHitStore, settings.projectBpm ?? 0),
    )
    if (layers.every((layer, i) => layer === source[i])) return ctx
    return { ...ctx, settings: { ...settings, layers } }
  }

  update(inputCtx: PixiCompositorContext, dt: number) {
    if (this.disposed) return
    const ctx = this.withAnimatedParams(inputCtx)
    this.lastCtx = ctx
    const audioTime = ctx.audio.time
    this.audioSeemsPlaying = Math.abs(audioTime - this.lastAudioTime) > 0.0005
    this.lastAudioTime = audioTime

    const layers = ctx.settings.layers ?? []
    const structSig = layerStructureSignature(layers)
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
    this.updateCustomLayers(ctx, dt)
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
    this.applyLayerBlendModes(layers)
    try {
      this.updateSelectionOverlay(ctx)
    } catch {
      /* selection overlay teardown race */
    }
  }

  /** The root display object a layer draws into, whichever renderer owns it. */
  private layerRootNode(layerId: string): Container | null {
    return (
      this.layerSprites.get(layerId)?.sprite
      ?? this.circularBarsLayers.get(layerId)?.getContainer()
      ?? this.customLayers.get(layerId)?.getContainer()
      ?? this.object3dLayers.get(layerId)?.getContainer()
      ?? this.shaderLayers.get(layerId)?.getContainer()
      ?? null
    )
  }

  /** Assign each layer's Photoshop-style blend mode to its root display object. */
  private applyLayerBlendModes(layers: VisualizerLayer[]) {
    let advanced = false
    for (const layer of layers) {
      const node = this.layerRootNode(layer.id)
      if (!node) continue
      const mode = resolveLayerBlendMode(layer.blendMode)
      if (node.blendMode !== mode) node.blendMode = mode
      if (layer.visible && isAdvancedLayerBlendMode(mode)) advanced = true
    }
    this.advancedBlendInUse = advanced
  }

  /** True when a visible layer uses a blend mode that reads the pixels beneath it. */
  needsBackBuffer(): boolean {
    return this.advancedBlendInUse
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
    for (const entry of this.customLayers.values()) {
      entry.dispose()
    }
    this.customLayers.clear()
    this.customLayerTypes.clear()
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

/** Where a video layer should be at timeline time `timeSec` (looped or held on its last frame). */
function videoTargetTime(video: HTMLVideoElement, layer: VideoLayer, timeSec: number): number {
  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
  const target = Math.max(0, timeSec)
  if (duration <= 0) return target
  return layer.loop ? target % duration : Math.min(target, duration)
}

const VIDEO_SEEK_TIMEOUT_MS = 5_000

/** Seek and wait for the frame; gives up after a timeout so one bad file can't hang an export. */
function seekVideo(video: HTMLVideoElement, targetTime: number): Promise<void> {
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const done = () => {
      video.removeEventListener('seeked', done)
      video.removeEventListener('error', done)
      if (timer) clearTimeout(timer)
      resolve()
    }
    video.addEventListener('seeked', done)
    video.addEventListener('error', done)
    timer = setTimeout(done, VIDEO_SEEK_TIMEOUT_MS)
    try {
      video.currentTime = targetTime
    } catch {
      done()
    }
  })
}
