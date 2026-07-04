import * as THREE from 'three'
import {
  IMAGE_LAYER_FRAGMENT,
  IMAGE_LAYER_VERTEX,
} from '~/engine/shaders/imageLayerEffectsShader'
import type { ImageLayer } from '~/types/layers'
import type { AudioReactiveState } from '~/types/visualizer'
import { computeAudioReactiveGlitchAmount, mapGlitchShaderStrength } from '~/utils/imageLayerEffects'

export type ImageLayerShaderMaterial = THREE.ShaderMaterial & {
  userData: { isImageLayerMaterial: true }
}

export function createImageLayerShaderMaterial(opacity: number): ImageLayerShaderMaterial {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: null as THREE.Texture | null },
      color: { value: new THREE.Color(0xffffff) },
      opacity: { value: opacity },
      uFilmGrain: { value: 0 },
      uGlitch: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: IMAGE_LAYER_VERTEX,
    fragmentShader: IMAGE_LAYER_FRAGMENT,
    transparent: true,
    depthWrite: true,
  }) as ImageLayerShaderMaterial

  material.userData = { isImageLayerMaterial: true }
  return material
}

export function isImageLayerShaderMaterial(
  material: THREE.Material,
): material is ImageLayerShaderMaterial {
  return material instanceof THREE.ShaderMaterial
    && material.userData?.isImageLayerMaterial === true
}

export function syncImageLayerShaderMaterial(
  material: ImageLayerShaderMaterial,
  layer: ImageLayer,
  time: number,
  audio?: AudioReactiveState,
  projectIntensity = 1,
) {
  material.uniforms.uFilmGrain!.value = Math.max(0, Math.min(1, layer.filmGrain ?? 0))
  material.uniforms.uGlitch!.value = audio
    ? mapGlitchShaderStrength(computeAudioReactiveGlitchAmount(layer.glitch ?? 0, audio, projectIntensity))
    : mapGlitchShaderStrength(Math.max(0, Math.min(0.01, layer.glitch ?? 0)))
  material.uniforms.uTime!.value = time
  material.uniforms.opacity!.value = layer.opacity
  material.transparent = layer.opacity < 1 || material.uniforms.uFilmGrain!.value > 0.001
  material.depthWrite = layer.opacity >= 1
  material.uniforms.color!.value.set(layer.tint || '#ffffff')
}
