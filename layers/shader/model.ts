import type { LayerParamKey } from '~/types/layerParamModulation'
import {
  BASE_LAYER_DEFAULTS,
  EMPTY_LAYER_AUDIO_ANIMATION,
  clampLayerName,
  resolveLayerAxisScale,
  type BaseLayer,
} from '@/layers/shared/base'

export interface ShaderUniformDrive {
  drive: string
  amount: number
}

export interface ShaderLayer extends BaseLayer {
  type: 'shader'
  presetId: string
  uniformValues: Record<string, number | string>
  uniformModulations?: Record<string, ShaderUniformDrive[]>
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

export const SHADER_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Shader',
  visible: true,
  opacity: 1,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

export const SHADER_LAYER_PARAM_KEYS: LayerParamKey[] = [
  'scale',
  'offsetX',
  'offsetY',
  'rotation',
  'opacity',
  'intensity',
]

export const SHADER_LAYER_LABEL = 'Shader'

export function createShaderLayer(partial: Partial<ShaderLayer> & { presetId: string }): ShaderLayer {
  return {
    id: partial.id ?? crypto.randomUUID(),
    name: clampLayerName(partial.name ?? SHADER_LAYER_DEFAULTS.name),
    type: 'shader',
    visible: partial.visible ?? SHADER_LAYER_DEFAULTS.visible,
    opacity: partial.opacity ?? SHADER_LAYER_DEFAULTS.opacity,
    locked: partial.locked ?? SHADER_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    presetId: partial.presetId,
    uniformValues: partial.uniformValues ?? {},
    uniformModulations: partial.uniformModulations,
    offsetX: partial.offsetX ?? SHADER_LAYER_DEFAULTS.offsetX,
    offsetY: partial.offsetY ?? SHADER_LAYER_DEFAULTS.offsetY,
    scale: partial.scale ?? SHADER_LAYER_DEFAULTS.scale,
    rotation: partial.rotation ?? SHADER_LAYER_DEFAULTS.rotation,
    paramModulations: partial.paramModulations,
    audioAnimation: partial.audioAnimation ?? { ...EMPTY_LAYER_AUDIO_ANIMATION },
  }
}

export function resetShaderToFactory(layer: ShaderLayer): ShaderLayer {
  return createShaderLayer({
    id: layer.id,
    name: layer.name,
    presetId: layer.presetId,
    uniformValues: layer.uniformValues,
    paramModulations: undefined,
    uniformModulations: undefined,
    audioAnimation: { ...EMPTY_LAYER_AUDIO_ANIMATION },
  })
}

export function isShaderAtFactoryDefaults(layer: ShaderLayer): boolean {
  return (
    layer.visible === SHADER_LAYER_DEFAULTS.visible
    && layer.opacity === SHADER_LAYER_DEFAULTS.opacity
    && layer.locked === SHADER_LAYER_DEFAULTS.locked
    && layer.offsetX === SHADER_LAYER_DEFAULTS.offsetX
    && layer.offsetY === SHADER_LAYER_DEFAULTS.offsetY
    && layer.scale === SHADER_LAYER_DEFAULTS.scale
    && layer.rotation === SHADER_LAYER_DEFAULTS.rotation
  )
}

export function shaderLayersMatch(a: ShaderLayer, b: ShaderLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.presetId === b.presetId
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.scale === b.scale
    && a.rotation === b.rotation
    && JSON.stringify(a.uniformValues) === JSON.stringify(b.uniformValues)
    && JSON.stringify(a.uniformModulations) === JSON.stringify(b.uniformModulations)
  )
}