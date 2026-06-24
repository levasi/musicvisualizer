import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import {
  CHROMATIC_FRAGMENT,
  COPY_VERTEX,
  GRAIN_FRAGMENT,
  TRAIL_FRAGMENT,
  VIGNETTE_FRAGMENT,
} from '~/engine/shaders/postShader'
import type { AudioReactiveState, PostFXSettings } from '~/types/visualizer'

export class PostProcessingPipeline {
  composer: EffectComposer
  private renderPass: RenderPass
  private bloomPass: UnrealBloomPass
  private trailPass: ShaderPass
  private chromaticPass: ShaderPass
  private vignettePass: ShaderPass
  private grainPass: ShaderPass
  private feedbackTarget: THREE.WebGLRenderTarget
  private enabled = { bloom: true, trails: true }

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    size: { width: number; height: number },
  ) {
    this.composer = new EffectComposer(renderer)
    this.renderPass = new RenderPass(scene, camera)
    this.composer.addPass(this.renderPass)

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      1.2,
      0.4,
      0.35,
    )
    this.composer.addPass(this.bloomPass)

    this.feedbackTarget = new THREE.WebGLRenderTarget(size.width, size.height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    })

    this.trailPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        // Set after construction — ShaderPass clones uniforms and cannot clone render-target textures.
        tFeedback: { value: null },
        uTrail: { value: 0.35 },
        uTime: { value: 0 },
      },
      vertexShader: COPY_VERTEX,
      fragmentShader: TRAIL_FRAGMENT,
    })
    this.trailPass.uniforms.tFeedback!.value = this.feedbackTarget.texture
    this.composer.addPass(this.trailPass)

    this.chromaticPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uAmount: { value: 0.35 },
        uBass: { value: 0 },
      },
      vertexShader: COPY_VERTEX,
      fragmentShader: CHROMATIC_FRAGMENT,
    })
    this.composer.addPass(this.chromaticPass)

    this.vignettePass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uVignette: { value: 0.45 },
      },
      vertexShader: COPY_VERTEX,
      fragmentShader: VIGNETTE_FRAGMENT,
    })
    this.composer.addPass(this.vignettePass)

    this.grainPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uGrain: { value: 0.12 },
        uTime: { value: 0 },
      },
      vertexShader: COPY_VERTEX,
      fragmentShader: GRAIN_FRAGMENT,
    })
    this.grainPass.renderToScreen = true
    this.composer.addPass(this.grainPass)
  }

  setQuality(enableBloom: boolean, enableTrails: boolean) {
    this.enabled.bloom = enableBloom
    this.enabled.trails = enableTrails
    this.bloomPass.enabled = enableBloom
    this.trailPass.enabled = enableTrails
  }

  applySettings(
    settings: PostFXSettings,
    audio: AudioReactiveState,
    multipliers?: { bloom?: number; chromatic?: number },
  ) {
    const bloomMul = multipliers?.bloom ?? 1
    const chromMul = multipliers?.chromatic ?? 1

    this.bloomPass.strength = settings.bloom * bloomMul * (1 + audio.kick * 0.5)
    this.bloomPass.threshold = settings.bloomThreshold
    this.bloomPass.radius = 0.4 + audio.bass * 0.3

    this.trailPass.uniforms.uTrail!.value = settings.trail
    this.chromaticPass.uniforms.uAmount!.value = settings.chromaticAberration * chromMul
    this.chromaticPass.uniforms.uBass!.value = audio.bass
    this.vignettePass.uniforms.uVignette!.value = settings.vignette
    this.grainPass.uniforms.uGrain!.value = settings.filmGrain
    this.grainPass.uniforms.uTime!.value = audio.time
  }

  render() {
    this.composer.render()
    const renderer = this.composer.renderer as THREE.WebGLRenderer
    renderer.setRenderTarget(this.feedbackTarget)
    renderer.render(this.renderPass.scene, this.renderPass.camera)
    renderer.setRenderTarget(null)
  }

  setSize(width: number, height: number) {
    this.composer.setSize(width, height)
    this.bloomPass.resolution.set(width, height)
    this.feedbackTarget.setSize(width, height)
  }

  dispose() {
    this.composer.dispose()
    this.feedbackTarget.dispose()
  }
}
