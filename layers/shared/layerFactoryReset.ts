import {
  OBJECT3D_LAYER_DEFAULTS,
  SHADER_LAYER_DEFAULTS,
  type Object3DLayer,
  type ShaderLayer,
  type VisualizerLayer,
} from '@/types/layers'
import { defaultShaderUniformValues, type ShaderPreset } from '@/types/shaderPreset'
import type { Object3DTemplate } from '@/types/object3dTemplate'
import { getLayerDefinition } from '@/layers/registry'
import { EMPTY_LAYER_AUDIO_ANIMATION } from '@/layers/shared/base'
import { resetLayerParamModulations } from '@/layers/shared/layerParamModulation'

/**
 * Patch that returns a layer to factory settings, keeping its id, name and media.
 * Object3D and shader layers reset to their template / preset defaults.
 * Returns null for types with no reset (e.g. template-specific layers).
 */
export function buildLayerFactoryReset(
  layer: VisualizerLayer,
  catalogs: { shaderPresets: ShaderPreset[]; object3dTemplates: Object3DTemplate[] },
): Partial<VisualizerLayer> | null {
  if (layer.type === 'object3d') {
    const object3d = layer as Object3DLayer
    const template = catalogs.object3dTemplates.find((t) => t.id === object3d.templateId)
    const transform = template?.data.defaultTransform
    return {
      type: 'object3d',
      templateId: object3d.templateId,
      visible: OBJECT3D_LAYER_DEFAULTS.visible,
      opacity: OBJECT3D_LAYER_DEFAULTS.opacity,
      locked: OBJECT3D_LAYER_DEFAULTS.locked,
      optionValues: template
        ? { ...template.data.defaultOptionValues }
        : { ...object3d.optionValues },
      text: template?.data.previewText ?? object3d.text,
      offsetX: transform?.offsetX ?? OBJECT3D_LAYER_DEFAULTS.offsetX,
      offsetY: transform?.offsetY ?? OBJECT3D_LAYER_DEFAULTS.offsetY,
      scale: transform?.scale ?? OBJECT3D_LAYER_DEFAULTS.scale,
      rotationX: transform?.rotationX ?? OBJECT3D_LAYER_DEFAULTS.rotationX,
      rotationY: transform?.rotationY ?? OBJECT3D_LAYER_DEFAULTS.rotationY,
      rotationZ: transform?.rotationZ ?? OBJECT3D_LAYER_DEFAULTS.rotationZ,
      blendMode: undefined,
      paramModulations: resetLayerParamModulations(layer),
      audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
    } as Partial<VisualizerLayer>
  }

  if (layer.type === 'shader') {
    const preset = catalogs.shaderPresets.find((p) => p.id === (layer as ShaderLayer).presetId)
    return {
      visible: SHADER_LAYER_DEFAULTS.visible,
      opacity: SHADER_LAYER_DEFAULTS.opacity,
      locked: SHADER_LAYER_DEFAULTS.locked,
      scale: SHADER_LAYER_DEFAULTS.scale,
      offsetX: SHADER_LAYER_DEFAULTS.offsetX,
      offsetY: SHADER_LAYER_DEFAULTS.offsetY,
      rotation: SHADER_LAYER_DEFAULTS.rotation,
      uniformValues: preset ? defaultShaderUniformValues(preset.data.uniformDefs) : {},
      uniformModulations: undefined,
      blendMode: undefined,
      paramModulations: resetLayerParamModulations(layer),
      audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
    } as Partial<VisualizerLayer>
  }

  if (layer.type === 'specific' || layer.type === 'text3d') return null
  const definition = getLayerDefinition(layer.type)
  if (!definition) return null

  return {
    ...definition.resetToFactory(layer),
    id: layer.id,
    name: layer.name,
    ...(layer.type === 'image' ? { imageUrl: layer.imageUrl } : {}),
    ...(layer.type === 'video' ? { videoUrl: layer.videoUrl } : {}),
    blendMode: undefined,
    paramModulations: resetLayerParamModulations(layer),
  } as Partial<VisualizerLayer>
}
