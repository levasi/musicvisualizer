import { Application, Container } from 'pixi.js'
// Registers the Photoshop-style blend modes beyond normal/add/multiply/screen.
import 'pixi.js/advanced-blend-modes'
import { PixiLayerCompositor } from '~/engine/pixi/PixiLayerCompositor'
import type { EngineSize } from '~/engine/types'
import type { AudioReactiveState, VisualizerSettings } from '~/types/visualizer'
import type { ShaderPreset } from '~/types/shaderPreset'
import type { Object3DTemplate } from '~/types/object3dTemplate'
import { parsePixiBackground } from '~/utils/pixiColor'
import type { SpectrumBandPulses } from '~/features/audio/spectrumBandHits'

import type { TextLayerTransformPatch } from '~/engine/pixi/PixiTextLayerTransform'

export interface PixiVisualEngineOptions {
  container: HTMLElement
  settings: VisualizerSettings
  transparent?: boolean
  enableLayerSelection?: boolean
  onLayerSelect?: (layerId: string | null, options?: { additive?: boolean }) => void
  onLayerTransform?: (layerId: string, patch: TextLayerTransformPatch) => void
  /** Fixed pixel size for offline export (skips container measurement). */
  fixedSize?: EngineSize
  /** Export mode: no RAF loop, resolution 1, minimal DOM styling. */
  headless?: boolean
}

export interface RenderFrameAtTimeParams {
  timeSec: number
  audio: AudioReactiveState
  frequencyData: Uint8Array
  waveformData?: Uint8Array | null
  waveformDataL?: Uint8Array | null
  waveformDataR?: Uint8Array | null
  sampleRate: number
  fftSize: number
  dt?: number
  /** Baked band hit pulses for this frame; omit to detect hits from `frequencyData`. */
  bandPulses?: SpectrumBandPulses | null
}

/**
 * PixiJS visual engine for 2D layer compositing in the editor preview.
 */
export class PixiVisualEngine {
  private app: Application | null = null
  private readonly container: HTMLElement
  private readonly compositor: PixiLayerCompositor
  private readonly layerRoot: Container
  private settings: VisualizerSettings
  private audio: AudioReactiveState
  private elapsed = 0
  private rafId = 0
  private running = false
  private frequencyData: Uint8Array | null = null
  private spectrumSampleRate = 44100
  private spectrumFftSize = 2048
  private initPromise: Promise<void>
  private disposed = false
  private playbackActive = false
  private exportFrozen = false
  private enableLayerSelection: boolean
  private onLayerSelect?: (layerId: string | null, options?: { additive?: boolean }) => void
  private onLayerTransform?: (layerId: string, patch: TextLayerTransformPatch) => void
  private stagePointerDownHandler?: (event: import('pixi.js').FederatedPointerEvent) => void
  private fixedSize: EngineSize | null = null
  private headless = false

  constructor(options: PixiVisualEngineOptions) {
    this.container = options.container
    this.fixedSize = options.fixedSize ?? null
    this.headless = options.headless ?? false
    this.settings = options.settings
    this.enableLayerSelection = options.enableLayerSelection ?? false
    this.onLayerSelect = options.onLayerSelect
    this.onLayerTransform = options.onLayerTransform
    this.audio = this.emptyAudio()
    this.layerRoot = new Container()
    this.compositor = new PixiLayerCompositor(this.layerRoot, () => this.onCompositorInvalidate())
    // Export renders frame by frame at its own pace; videos must seek per frame, not play.
    if (this.headless) this.compositor.setOfflineVideo(true)
    this.initPromise = this.initApp(options.transparent ?? false)
    if (typeof document !== 'undefined' && !this.headless) {
      document.addEventListener('visibilitychange', this.onVisibility)
    }
  }

  private async initApp(transparent: boolean) {
    const { width, height } = this.getContainerSize()
    const bg = parsePixiBackground(this.settings.backgroundColor)

    const app = new Application()
    await app.init({
      width,
      height,
      background: bg.color,
      backgroundAlpha: transparent ? 0 : bg.alpha,
      antialias: true,
      resolution: this.headless ? 1 : Math.min(window.devicePixelRatio, 2),
      autoDensity: !this.headless,
      autoStart: false,
      preserveDrawingBuffer: true,
      // Forced to WebGL: shader layers compile admin-authored GLSL directly (GlProgram only,
      // no WGSL/GpuProgram counterpart), which WebGPU cannot run.
      preference: 'webgl',
    })

    if (this.disposed) {
      try {
        app.destroy({ removeView: true }, { children: true })
      } catch {
        /* teardown race */
      }
      return
    }

    app.canvas.style.display = 'block'
    if (this.headless) {
      app.canvas.style.width = `${width}px`
      app.canvas.style.height = `${height}px`
      // Stay hidden until Remotion paints the first frame — avoids a black WebGL clear in early captures.
      app.canvas.style.visibility = 'hidden'
    } else {
      app.canvas.style.width = '100%'
      app.canvas.style.height = '100%'
    }
    app.canvas.style.touchAction = 'none'
    this.container.appendChild(app.canvas)
    // Full-screen hitArea so empty-canvas clicks reach the stage (deselect layers).
    app.stage.eventMode = 'static'
    app.stage.hitArea = app.screen
    this.layerRoot.eventMode = 'static'
    this.layerRoot.interactiveChildren = true
    app.stage.addChild(this.layerRoot)
    this.compositor.setRenderResolution(app.renderer.resolution)
    this.app = app

    this.stagePointerDownHandler = (event) => {
      if (this.disposed) return
      this.compositor.onStagePointerDown(event)
      if (!this.exportFrozen) {
        this.start()
        this.paint()
      }
    }
    app.stage.on('pointerdown', this.stagePointerDownHandler)

    this.compositor.setInteractionCanvas(app.canvas)
    this.compositor.setLayerSelection(
      this.enableLayerSelection,
      this.onLayerSelect,
      this.wrapLayerTransform(this.onLayerTransform),
    )
    this.syncCompositor()

    if (!this.headless) {
      const ro = new ResizeObserver(() => {
        if (this.disposed) return
        requestAnimationFrame(() => {
          if (!this.disposed) this.resize()
        })
      })
      ro.observe(this.container)
        ; (this as unknown as { _ro: ResizeObserver })._ro = ro
    }
  }

  private emptyAudio(): AudioReactiveState {
    return {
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
    }
  }

  private getContainerSize(): EngineSize {
    if (this.fixedSize) {
      return {
        width: Math.max(1, this.fixedSize.width),
        height: Math.max(1, this.fixedSize.height),
      }
    }
    const width = this.container.clientWidth
    const height = this.container.clientHeight
    if (width > 0 && height > 0) {
      return {
        width: Math.max(1, width),
        height: Math.max(1, height),
      }
    }
    const rect = this.container.getBoundingClientRect()
    return {
      width: Math.max(1, Math.round(rect.width)),
      height: Math.max(1, Math.round(rect.height)),
    }
  }

  private applyBackground() {
    if (!this.app) return
    const bg = parsePixiBackground(this.settings.backgroundColor)
    this.app.renderer.background.color = bg.color
    this.app.renderer.background.alpha = bg.alpha
  }

  private compositorContext(): import('~/engine/pixi/PixiLayerCompositor').PixiCompositorContext {
    return {
      settings: this.settings,
      audio: this.audio,
      size: this.getContainerSize(),
      elapsed: this.elapsed,
    }
  }

  private syncCompositor() {
    this.compositor.onSettingsChange(this.settings, this.compositorContext())
  }

  async ready() {
    await this.initPromise
    if (this.disposed) return
    // Fonts + textures must resolve before export capture, otherwise layers pop in over the first frames.
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      try {
        await document.fonts.ready
      } catch {
        /* ignore font readiness failures */
      }
    }
    if (this.disposed) return
    // Rebuild text canvases with loaded fonts, then wait for any remaining image/video loads.
    this.compositor.invalidateTextContent()
    this.syncCompositor()
    await this.compositor.waitForAssetsReady()
  }

  setAudio(
    audio: AudioReactiveState,
    frequencyData?: Uint8Array,
    sampleRate?: number,
    fftSize?: number,
    waveformData?: Uint8Array | null,
    waveformDataL?: Uint8Array | null,
    waveformDataR?: Uint8Array | null,
  ) {
    this.audio = audio
    this.frequencyData = frequencyData ?? null
    if (sampleRate) this.spectrumSampleRate = sampleRate
    if (fftSize) this.spectrumFftSize = fftSize
    this.compositor.setFrequencyData(
      frequencyData ?? new Uint8Array(0),
      this.spectrumSampleRate,
      this.spectrumFftSize,
    )
    if (waveformData !== undefined) {
      this.compositor.setWaveformData(waveformData)
    }
    if (waveformDataL !== undefined || waveformDataR !== undefined) {
      this.compositor.setStereoWaveformData(
        waveformDataL ?? waveformData ?? null,
        waveformDataR ?? waveformDataL ?? waveformData ?? null,
      )
    }
    this.maybePaint()
  }

  setSettings(settings: VisualizerSettings) {
    if (this.disposed) return
    this.settings = settings
    this.applyBackground()
    this.compositor.onSettingsChange(settings, this.compositorContext())
    this.maybePaint()
  }

  setPlaybackActive(active: boolean) {
    this.playbackActive = active
    this.syncLoop()
  }

  setExportFrozen(frozen: boolean) {
    this.exportFrozen = frozen
    if (frozen) this.stop()
    else this.syncLoop()
  }

  isLayerDragging() {
    return this.compositor.isDragging()
  }

  patchLayer(layerId: string, patch: TextLayerTransformPatch) {
    const layers = this.settings.layers ?? []
    this.settings = {
      ...this.settings,
      layers: layers.map((layer) =>
        layer.id === layerId ? ({ ...layer, ...patch } as typeof layer) : layer,
      ),
    }
  }

  deselectLayer() {
    if (!this.compositor.deselectLayer()) return
    this.settings = { ...this.settings, selectedLayerId: null, selectedLayerIds: [] }
  }

  setLayerSelection(
    enabled: boolean,
    onSelect?: (layerId: string | null, options?: { additive?: boolean }) => void,
    onTransform?: (layerId: string, patch: TextLayerTransformPatch) => void,
  ) {
    this.enableLayerSelection = enabled
    this.onLayerSelect = onSelect
    this.onLayerTransform = onTransform
    this.compositor.setLayerSelection(
      enabled,
      onSelect,
      this.wrapLayerTransform(onTransform),
    )
    if (this.app) {
      this.compositor.setInteractionCanvas(this.app.canvas)
    }
  }

  setLayerSnapEnabled(enabled: boolean) {
    this.compositor.setLayerSnapEnabled(enabled)
  }

  setShaderPresets(presets: ShaderPreset[]) {
    this.compositor.setShaderPresets(presets)
    this.maybePaint()
  }

  setObject3DTemplates(templates: Object3DTemplate[]) {
    this.compositor.setObject3DTemplates(templates)
    this.maybePaint()
  }

  private wrapLayerTransform(
    onTransform?: (layerId: string, patch: TextLayerTransformPatch) => void,
  ) {
    if (!onTransform) return undefined
    return (layerId: string, patch: TextLayerTransformPatch) => {
      this.patchLayer(layerId, patch)
      onTransform(layerId, patch)
    }
  }

  loadImage(_url: string, _layerId?: string) {
    this.compositor.onSettingsChange(this.settings, this.compositorContext())
    this.maybePaint()
  }

  resize() {
    if (this.disposed || !this.app) return
    const size = this.getContainerSize()
    if (size.width <= 0 || size.height <= 0) return
    this.app.renderer.resize(size.width, size.height)
    this.compositor.onResize(size)
    this.syncCompositor()
    this.maybePaint()
  }

  start() {
    if (this.disposed || this.running || this.exportFrozen) return
    this.running = true
    void this.initPromise.then(() => {
      if (!this.disposed && this.running) this.loop()
    })
  }

  stop() {
    this.running = false
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
  }

  private wantsLoop() {
    return (
      !this.disposed &&
      !this.exportFrozen &&
      !document.hidden &&
      (this.playbackActive || this.compositor.isDragging())
    )
  }

  private syncLoop() {
    if (this.wantsLoop()) this.start()
    else {
      this.stop()
      this.paint()
    }
  }

  private maybePaint() {
    if (this.headless || this.running || this.exportFrozen || this.disposed) return
    this.paint()
  }

  /** Live canvas updates while dragging (even when the playback loop is stopped). */
  private onCompositorInvalidate() {
    if (this.exportFrozen || this.disposed) return
    if (this.compositor.isDragging()) {
      this.paint(false)
      return
    }
    this.maybePaint()
  }

  private onVisibility = () => {
    if (this.disposed) return
    if (document.hidden) {
      this.stop()
      return
    }
    this.syncLoop()
  }

  private paint(advanceTime = false) {
    if (this.disposed || !this.app) return

    const app = this.app
    const size = this.getContainerSize()
    if (size.width <= 0 || size.height <= 0) return

    // Repaints for edits/drags while paused must not advance animation (rotation, particles).
    const dt = advanceTime ? 1 / 60 : 0
    this.elapsed += dt

    const audio = {
      ...this.audio,
      intensity: Math.min(1, this.audio.intensity * this.settings.intensity),
    }

    try {
      this.compositor.update(
        {
          settings: this.settings,
          audio,
          size,
          elapsed: this.elapsed,
        },
        dt,
      )

      if (!this.disposed && this.app === app) {
        this.renderApp(app)
      }
    } catch {
      this.stop()
    }
  }

  private loop = () => {
    if (!this.running || this.disposed || !this.app) return

    if (!this.wantsLoop()) {
      this.stop()
      this.paint()
      return
    }

    this.paint(true)

    if (this.running && !this.disposed && this.app) {
      this.rafId = requestAnimationFrame(this.loop)
    }
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.app?.canvas ?? null
  }

  /** True when any layer has a video, so export must seek it before each frame. */
  hasVideoLayers(): boolean {
    return this.compositor.hasVideoLayers()
  }

  /** Export: move every video layer to its frame at `timeSec`, ready for renderFrameAtTime. */
  async seekVideosForFrame(timeSec: number): Promise<void> {
    if (this.disposed) return
    await this.compositor.seekVideosForFrame(timeSec)
  }

  renderFrameAtTime(params: RenderFrameAtTimeParams) {
    if (this.disposed || !this.app) return

    const {
      timeSec,
      audio,
      frequencyData,
      waveformData = null,
      waveformDataL = null,
      waveformDataR = null,
      sampleRate,
      fftSize,
      dt = 1 / 60,
      bandPulses = null,
    } = params
    this.elapsed = timeSec
    this.audio = audio
    this.frequencyData = frequencyData
    this.spectrumSampleRate = sampleRate
    this.spectrumFftSize = fftSize
    this.compositor.setFrequencyData(frequencyData, sampleRate, fftSize)
    this.compositor.setWaveformData(waveformData)
    this.compositor.setStereoWaveformData(
      waveformDataL ?? waveformData,
      waveformDataR ?? waveformDataL ?? waveformData,
    )

    const size = this.getContainerSize()
    const scaledAudio = {
      ...audio,
      intensity: Math.min(1, audio.intensity * this.settings.intensity),
    }

    this.compositor.setBakedBandPulses(bandPulses)
    try {
      this.compositor.update(
        {
          settings: this.settings,
          audio: scaledAudio,
          size,
          elapsed: timeSec,
        },
        dt,
      )
    } finally {
      this.compositor.setBakedBandPulses(null)
    }
    this.renderApp(this.app)
  }

  /**
   * Advanced blend modes read the pixels beneath a layer, which WebGL can only do when the
   * scene renders into a back-buffer texture first. That costs an extra full-screen copy, so
   * it is switched on only while a visible layer needs it.
   */
  private renderApp(app: Application) {
    const renderer = app.renderer
    if ('backBuffer' in renderer) {
      const wanted = this.compositor.needsBackBuffer()
      if (renderer.backBuffer.useBackBuffer !== wanted) renderer.backBuffer.useBackBuffer = wanted
    }
    app.render()
  }

  async captureFrame(): Promise<Blob | null> {
    if (!this.app) return null
    this.renderApp(this.app)
    return new Promise((resolve) => {
      this.app!.canvas.toBlob(resolve, 'image/png')
    })
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.running = false
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility)
    }
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }

    const ro = (this as unknown as { _ro?: ResizeObserver })._ro
    ro?.disconnect()

    const app = this.app
    this.app = null

    if (app) {
      try {
        if (this.stagePointerDownHandler) {
          app.stage.off('pointerdown', this.stagePointerDownHandler)
          this.stagePointerDownHandler = undefined
        }
        app.ticker.stop()
        app.canvas.remove()
        app.stage.removeChild(this.layerRoot)
      } catch {
        /* ignore teardown races */
      }
    }

    try {
      this.compositor.dispose()
    } catch {
      /* ignore teardown races (e.g. Pixi Text texture pool already cleared) */
    }

    if (app) {
      try {
        app.destroy({ removeView: true }, { children: true })
      } catch {
        /* ignore teardown races */
      }
    }
  }
}
