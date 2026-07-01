import * as THREE from 'three'
import { LayerCompositor } from '~/engine/scenes/LayerCompositor'
import { PRESET_CONFIGS } from '~/engine/scenes/presetConfigs'
import { CameraController } from '~/engine/renderer/CameraController'
import { PerformanceManager } from '~/engine/renderer/PerformanceManager'
import { PostProcessingPipeline } from '~/engine/renderer/PostProcessingPipeline'
import { TimelineAutomation } from '~/engine/renderer/TimelineAutomation'
import type { EngineSize, IPresetScene } from '~/engine/types'
import type { ImageLayer, TextLayer } from '~/types/layers'
import type { AudioReactiveState, CinematicPreset, VisualizerSettings } from '~/types/visualizer'

export interface VisualEngineOptions {
  container: HTMLElement
  settings: VisualizerSettings
  preset: CinematicPreset
  transparent?: boolean
}

/**
 * Main WebGL visual engine — Three.js scene, post-processing, preset scenes.
 *
 * Pipeline: Audio → PresetScene → EffectComposer → Screen
 * Loop: performance adapt → camera → scene → post FX
 */
export class VisualEngine {
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.OrthographicCamera
  private composer: PostProcessingPipeline
  private cameraCtrl: CameraController
  private performance: PerformanceManager
  private timeline: TimelineAutomation
  private presetScene: IPresetScene
  private container: HTMLElement
  private settings: VisualizerSettings
  private audio: AudioReactiveState
  private elapsed = 0
  private rafId = 0
  private running = false
  private mouse = new THREE.Vector2()
  private frequencyData: Uint8Array | null = null
  private spectrumSampleRate = 44100
  private spectrumFftSize = 2048
  private fallbackPreset: CinematicPreset

  constructor(options: VisualEngineOptions) {
    this.container = options.container
    this.settings = options.settings
    this.fallbackPreset = options.preset
    this.audio = this.emptyAudio()

    const { width, height } = this.getContainerSize()

    this.scene = new THREE.Scene()
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    this.updateOrthoProjection(width, height)
    this.camera.position.set(0, 0, 10)
    this.camera.lookAt(0, 0, 0)

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: options.transparent ?? false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(width, height)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.1
    this.container.appendChild(this.renderer.domElement)
    const canvas = this.renderer.domElement
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'

    this.composer = new PostProcessingPipeline(this.renderer, this.scene, this.camera, { width, height })
    this.cameraCtrl = new CameraController(this.camera, this.settings.camera)
    this.performance = new PerformanceManager()
    this.timeline = new TimelineAutomation(this.settings.timeline)
    this.presetScene = new LayerCompositor()

    this.initScene({ width, height })
    this.bindEvents()
  }

  private emptyAudio(): AudioReactiveState {
    return {
      volume: 0, bass: 0, mids: 0, treble: 0, kick: 0, kickHit: false, snare: 0, snareHit: false, hihat: 0,
      vocals: 0, beat: 0, energy: 0, mood: 0,
      rms: 0, beatPulse: 0, intensity: 0, transient: 0,
      envelopes: { bass: 0, mids: 0, treble: 0, master: 0 },
      time: 0, bpmEstimate: 120, barPhase: 0,
    }
  }

  private initScene(size: EngineSize) {
    this.presetScene.init({
      scene: this.scene,
      camera: this.camera,
      settings: this.settings,
      audio: this.audio,
      size,
      elapsed: 0,
    })
    this.applyPostFX()
  }

  private getActiveShaderPreset(): CinematicPreset {
    return this.fallbackPreset
  }

  /** True when showing uploaded images without post-processing or camera motion. */
  private usePlainComposition(): boolean {
    return (this.settings.layers ?? []).some((l) => {
      if (!l.visible) return false
      if (l.type === 'image') return !!(l as ImageLayer).imageUrl
      if (l.type === 'text') return !!(l as TextLayer).text.trim()
      if (l.type === 'timer') return true
      return false
    })
  }

  private applyPostFX() {
    const config = PRESET_CONFIGS[this.getActiveShaderPreset()]
    this.composer.applySettings(this.settings.postFX, this.audio, {
      bloom: config.bloomMultiplier,
      chromatic: config.chromaticMultiplier,
    })
  }

  private updateOrthoProjection(width: number, height: number) {
    const aspect = width / height
    const halfH = 1
    const halfW = halfH * aspect
    this.camera.left = -halfW
    this.camera.right = halfW
    this.camera.top = halfH
    this.camera.bottom = -halfH
    this.camera.updateProjectionMatrix()
  }

  private getContainerSize(): EngineSize {
    return {
      width: Math.max(1, this.container.clientWidth),
      height: Math.max(1, this.container.clientHeight),
    }
  }

  private bindEvents() {
    const onMove = (e: MouseEvent | TouchEvent) => {
      const rect = this.container.getBoundingClientRect()
      const clientX = 'touches' in e ? e.touches[0]?.clientX ?? 0 : e.clientX
      const clientY = 'touches' in e ? e.touches[0]?.clientY ?? 0 : e.clientY
      this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1
      this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1
    }
    this.container.addEventListener('mousemove', onMove)
    this.container.addEventListener('touchmove', onMove, { passive: true })

    const ro = new ResizeObserver(() => this.resize())
    ro.observe(this.container)
    ;(this as unknown as { _ro: ResizeObserver })._ro = ro
  }

  setAudio(
    audio: AudioReactiveState,
    frequencyData?: Uint8Array,
    sampleRate?: number,
    fftSize?: number,
  ) {
    this.audio = audio
    this.frequencyData = frequencyData ?? null
    if (sampleRate) this.spectrumSampleRate = sampleRate
    if (fftSize) this.spectrumFftSize = fftSize
    const compositor = this.presetScene as LayerCompositor
    compositor.setFrequencyData?.(
      frequencyData ?? new Uint8Array(0),
      this.spectrumSampleRate,
      this.spectrumFftSize,
    )
  }

  setSettings(settings: VisualizerSettings) {
    this.settings = settings
    this.cameraCtrl.setSettings(settings.camera)
    this.timeline.setSettings(settings.timeline)

    const compositor = this.presetScene as LayerCompositor
    compositor.syncLayers(settings.layers ?? [], {
      scene: this.scene,
      camera: this.camera,
      settings,
      audio: this.audio,
      size: this.getContainerSize(),
      elapsed: this.elapsed,
    })

    this.applyPostFX()
  }

  setPreset(preset: CinematicPreset) {
    this.fallbackPreset = preset
    this.applyPostFX()
  }

  loadImage(_url: string, _layerId?: string) {
    this.presetScene.onSettingsChange(this.settings)
  }

  resize() {
    const size = this.getContainerSize()
    this.renderer.setSize(size.width, size.height)
    this.composer.setSize(size.width, size.height)
    this.updateOrthoProjection(size.width, size.height)
    this.presetScene.onResize(size)
  }

  start() {
    if (this.running) return
    this.running = true
    this.loop()
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.rafId)
  }

  private loop = () => {
    if (!this.running) return
    this.rafId = requestAnimationFrame(this.loop)

    if (this.performance.isHidden) return

    const dt = this.performance.tick()
    this.elapsed += dt

    const quality = this.performance.adapt(this.settings.quality, this.settings.particleCount)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatio))
    this.composer.setQuality(quality.enableBloom, quality.enableTrails)

    const timeline = this.timeline.update(this.audio.barPhase, dt)
    if (timeline.shouldSwitchPreset && timeline.nextPreset) {
      this.setPreset(timeline.nextPreset)
    }

    const audio = {
      ...this.audio,
      intensity: Math.min(1, this.audio.intensity * timeline.intensityBoost * this.settings.intensity),
    }

    const plain = this.usePlainComposition()

    if (!plain) {
      this.cameraCtrl.update(audio, dt, this.elapsed)
      const config = PRESET_CONFIGS[this.getActiveShaderPreset()]
      this.composer.applySettings(this.settings.postFX, audio, {
        bloom: config.bloomMultiplier,
        chromatic: config.chromaticMultiplier,
      })
    }

    this.presetScene.update({
      scene: this.scene,
      camera: this.camera,
      settings: this.settings,
      audio,
      size: this.getContainerSize(),
      elapsed: this.elapsed,
    }, dt)

    if (plain) {
      this.renderer.render(this.scene, this.camera)
    } else {
      this.composer.render()
    }
  }

  getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement
  }

  async captureFrame(): Promise<Blob | null> {
    if (this.usePlainComposition()) {
      this.renderer.render(this.scene, this.camera)
    } else {
      this.composer.render()
    }
    return new Promise((resolve) => {
      this.renderer.domElement.toBlob(resolve, 'image/png')
    })
  }

  dispose() {
    this.stop()
    this.presetScene.dispose()
    this.composer.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
