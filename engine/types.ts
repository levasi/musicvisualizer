import type * as THREE from 'three'
import type { AudioReactiveState, CinematicPreset, PostFXSettings, VisualizerSettings } from '~/types/visualizer'

export interface EngineSize {
  width: number
  height: number
}

export interface PresetShaderUniforms {
  uTime: { value: number }
  uBass: { value: number }
  uMids: { value: number }
  uTreble: { value: number }
  uKick: { value: number }
  uBeat: { value: number }
  uIntensity: { value: number }
  uTransient: { value: number }
  uPrimary: { value: THREE.Color }
  uSecondary: { value: THREE.Color }
  uTexture: { value: THREE.Texture | null }
  uResolution: { value: THREE.Vector2 }
  uEffectMix: { value: number }
  uDistortion: { value: number }
  uRgbSplit: { value: number }
  uScanlines: { value: number }
  uGlitch: { value: number }
  uZoom: { value: number }
  uNoise: { value: number }
  uFeedback: { value: number }
}

export interface PresetConfig {
  id: CinematicPreset
  label: string
  effectMix: number
  distortion: number
  rgbSplit: number
  scanlines: number
  glitch: number
  zoom: number
  noise: number
  feedback: number
  particleColor: string
  particleOrbit: number
  particleExplode: number
  bloomMultiplier: number
  chromaticMultiplier: number
  backgroundColor: string
}

export interface PresetSceneContext {
  scene: THREE.Scene
  camera: THREE.Camera
  settings: VisualizerSettings
  audio: AudioReactiveState
  size: EngineSize
  elapsed: number
}

export interface IPresetScene {
  readonly id: CinematicPreset
  init(ctx: PresetSceneContext): void
  update(ctx: PresetSceneContext, dt: number): void
  onResize(size: EngineSize): void
  onSettingsChange(settings: VisualizerSettings): void
  dispose(): void
}

export interface PostPipelineConfig extends PostFXSettings {
  bloomMultiplier?: number
  chromaticMultiplier?: number
}

export interface ExportFrameHook {
  captureFrame: () => Promise<Blob | null>
  getCanvas: () => HTMLCanvasElement | null
}
