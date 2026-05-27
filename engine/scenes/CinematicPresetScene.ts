import * as THREE from 'three'
import { AudioRing } from '~/engine/effects/AudioRing'
import { ParticleField } from '~/engine/effects/ParticleField'
import { Starfield } from '~/engine/effects/Starfield'
import {
  applyPresetToMaterial,
  createAudioReactiveMaterial,
  updateMaterialAudio,
} from '~/engine/materials/AudioReactiveImageMaterial'
import { PRESET_CONFIGS } from '~/engine/scenes/presetConfigs'
import type { EngineSize, IPresetScene, PresetSceneContext } from '~/engine/types'
import type { CinematicPreset } from '~/types/visualizer'

export class CinematicPresetScene implements IPresetScene {
  readonly id: CinematicPreset
  private config = PRESET_CONFIGS['neon-pulse']
  private imageMesh: THREE.Mesh | null = null
  private material: THREE.ShaderMaterial | null = null
  private particles: ParticleField | null = null
  private ring: AudioRing | null = null
  private starfield: Starfield | null = null
  private texture: THREE.Texture | null = null
  private textureLoader = new THREE.TextureLoader()
  private sceneRef: THREE.Scene | null = null
  private frequencyData: Uint8Array | null = null

  constructor(id: CinematicPreset) {
    this.id = id
    this.config = PRESET_CONFIGS[id]
  }

  init(ctx: PresetSceneContext) {
    this.sceneRef = ctx.scene
    this.config = PRESET_CONFIGS[this.id]

    const primary = new THREE.Color(ctx.settings.primaryColor)
    const secondary = new THREE.Color(ctx.settings.secondaryColor)
    const resolution = new THREE.Vector2(ctx.size.width, ctx.size.height)

    this.material = createAudioReactiveMaterial(null, resolution, primary, secondary)
    applyPresetToMaterial(this.material, this.config)

    const geometry = new THREE.PlaneGeometry(6, 6)
    this.imageMesh = new THREE.Mesh(geometry, this.material)
    ctx.scene.add(this.imageMesh)

    ctx.scene.background = new THREE.Color(this.config.backgroundColor)

    this.particles = new ParticleField({
      count: ctx.settings.particleCount,
      color: new THREE.Color(this.config.particleColor),
      orbitStrength: this.config.particleOrbit,
      explodeStrength: this.config.particleExplode,
    })
    ctx.scene.add(this.particles.object)

    if (this.id === 'trap-nation') {
      this.ring = new AudioRing(primary)
      ctx.scene.add(this.ring.object)
    }

    if (this.id === 'cosmic-space') {
      this.starfield = new Starfield(2500)
      ctx.scene.add(this.starfield.object)
    }

    const imageUrl = ctx.settings.artworkImage || ctx.settings.backgroundImage
    if (imageUrl) this.loadTexture(imageUrl)
  }

  loadTexture(url: string) {
    this.textureLoader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      this.texture = tex
      if (this.material) {
        this.material.uniforms.uTexture!.value = tex
        this.material.uniforms.uHasTexture!.value = true
      }
    })
  }

  setFrequencyData(data: Uint8Array) {
    this.frequencyData = data
  }

  update(ctx: PresetSceneContext, dt: number) {
    if (!this.material || !this.imageMesh) return

    const audio = ctx.audio
    updateMaterialAudio(this.material, audio, ctx.elapsed)

    const intensity = ctx.settings.intensity
    this.material.uniforms.uEffectMix!.value = this.config.effectMix * intensity
    this.material.uniforms.uDistortion!.value = this.config.distortion * (1 + audio.bass * 0.5)
    this.material.uniforms.uRgbSplit!.value = this.config.rgbSplit * (1 + audio.treble * 0.3)
    this.material.uniforms.uGlitch!.value = this.config.glitch * (1 + audio.transient * 2)
    this.material.uniforms.uZoom!.value = this.config.zoom

    this.imageMesh.rotation.z = Math.sin(ctx.elapsed * 0.2) * audio.mids * 0.05
    this.imageMesh.scale.setScalar(1 + audio.kick * 0.05 * intensity)

    this.particles?.update(audio, dt)
    this.ring?.update(audio, this.frequencyData ?? undefined)
    this.starfield?.update(audio, dt)
  }

  onResize(size: EngineSize) {
    this.material?.uniforms.uResolution!.value.set(size.width, size.height)
  }

  onSettingsChange(settings: import('~/types/visualizer').VisualizerSettings) {
    if (!this.material) return
    this.material.uniforms.uPrimary!.value.set(settings.primaryColor)
    this.material.uniforms.uSecondary!.value.set(settings.secondaryColor)
    if (this.particles) {
      this.particles.setCount(settings.particleCount)
      this.particles.setColor(new THREE.Color(this.config.particleColor))
    }
    const imageUrl = settings.artworkImage || settings.backgroundImage
    if (imageUrl) this.loadTexture(imageUrl)
  }

  dispose() {
    this.particles?.dispose()
    this.ring?.dispose()
    this.starfield?.dispose()
    this.imageMesh?.geometry.dispose()
    this.material?.dispose()
    this.texture?.dispose()
    if (this.imageMesh && this.sceneRef) this.sceneRef.remove(this.imageMesh)
  }
}
