import * as THREE from 'three'
import { IMAGE_FRAGMENT, IMAGE_VERTEX } from '~/engine/shaders/imageShader'
import type { PresetConfig } from '~/engine/types'

export function createAudioReactiveMaterial(
  texture: THREE.Texture | null,
  resolution: THREE.Vector2,
  primary: THREE.Color,
  secondary: THREE.Color,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: IMAGE_VERTEX,
    fragmentShader: IMAGE_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uBass: { value: 0 },
      uMids: { value: 0 },
      uTreble: { value: 0 },
      uKick: { value: 0 },
      uBeat: { value: 0 },
      uIntensity: { value: 0 },
      uTransient: { value: 0 },
      uPrimary: { value: primary },
      uSecondary: { value: secondary },
      uTexture: { value: texture },
      uResolution: { value: resolution },
      uEffectMix: { value: 1 },
      uDistortion: { value: 0.3 },
      uRgbSplit: { value: 0.2 },
      uScanlines: { value: 0 },
      uGlitch: { value: 0 },
      uZoom: { value: 0 },
      uNoise: { value: 0.1 },
      uFeedback: { value: 0 },
      uHasTexture: { value: !!texture },
    },
  })
}

export function applyPresetToMaterial(
  material: THREE.ShaderMaterial,
  config: PresetConfig,
) {
  material.uniforms.uEffectMix!.value = config.effectMix
  material.uniforms.uDistortion!.value = config.distortion
  material.uniforms.uRgbSplit!.value = config.rgbSplit
  material.uniforms.uScanlines!.value = config.scanlines
  material.uniforms.uGlitch!.value = config.glitch
  material.uniforms.uZoom!.value = config.zoom
  material.uniforms.uNoise!.value = config.noise
  material.uniforms.uFeedback!.value = config.feedback
}

export function updateMaterialAudio(
  material: THREE.ShaderMaterial,
  audio: {
    bass: number
    mids: number
    treble: number
    kick: number
    beatPulse: number
    intensity: number
    transient: number
  },
  time: number,
) {
  material.uniforms.uTime!.value = time
  material.uniforms.uBass!.value = audio.bass
  material.uniforms.uMids!.value = audio.mids
  material.uniforms.uTreble!.value = audio.treble
  material.uniforms.uKick!.value = audio.kick
  material.uniforms.uBeat!.value = audio.beatPulse
  material.uniforms.uIntensity!.value = audio.intensity
  material.uniforms.uTransient!.value = audio.transient
}
