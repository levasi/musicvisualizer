import type { VisualizerLayer } from '@/types/layers'
import { getLayerDefinition } from '@/layers/registry'
import {
  layerParamModulationsAtDefaults,
  paramModulationEquals,
  resolveParamModulation,
} from '@/layers/shared/layerParamModulation'
import { DEFAULT_LAYER_BLEND_MODE, resolveLayerBlendMode } from '@/layers/shared/blendModes'

export function buildLayerBaselineMap(
  layers: VisualizerLayer[] | undefined,
): Record<string, VisualizerLayer> | null {
  if (!layers?.length) return null
  return Object.fromEntries(layers.map((layer) => [layer.id, layer]))
}

function paramModulationsMatchBaseline(layer: VisualizerLayer, baseline: VisualizerLayer): boolean {
  const keys = new Set([
    ...Object.keys(layer.paramModulations ?? {}),
    ...Object.keys(baseline.paramModulations ?? {}),
  ] as Array<import('@/types/layerParamModulation').LayerParamKey>)

  for (const key of keys) {
    if (
      !paramModulationEquals(
        resolveParamModulation(layer, key),
        resolveParamModulation(baseline, key),
      )
    ) {
      return false
    }
  }

  const legacy = layer.audioAnimation
  const baselineLegacy = baseline.audioAnimation
  if (legacy || baselineLegacy) {
    const props = ['scale', 'position', 'rotation', 'opacity'] as const
    for (const prop of props) {
      const a = legacy?.[prop] ?? []
      const b = baselineLegacy?.[prop] ?? []
      if (a.length !== b.length || a.some((drive, i) => drive !== b[i])) return false
    }
  }

  return true
}

export function isLayerAtFactoryDefaults(layer: VisualizerLayer): boolean {
  const def = getLayerDefinition(layer.type)
  if (!def) return true
  return (
    def.isAtFactoryDefaults(layer as never)
    && resolveLayerBlendMode(layer.blendMode) === DEFAULT_LAYER_BLEND_MODE
    && layerParamModulationsAtDefaults(layer)
  )
}

export function layersMatchResetBaseline(layer: VisualizerLayer, baseline: VisualizerLayer): boolean {
  if (layer.type !== baseline.type) return false
  const def = getLayerDefinition(layer.type)
  if (!def) return true
  return (
    def.matchesBaseline(layer as never, baseline as never)
    && resolveLayerBlendMode(layer.blendMode) === resolveLayerBlendMode(baseline.blendMode)
    && paramModulationsMatchBaseline(layer, baseline)
  )
}

export function isLayerAtResetBaseline(
  layer: VisualizerLayer,
  baseline?: VisualizerLayer | null,
): boolean {
  if (baseline && baseline.type === layer.type) {
    return layersMatchResetBaseline(layer, baseline)
  }
  return isLayerAtFactoryDefaults(layer)
}

export function layerResetValue<T>(
  layer: VisualizerLayer,
  baseline: VisualizerLayer | undefined,
  read: (layer: VisualizerLayer) => T,
  factoryDefault: T,
): T {
  if (baseline && baseline.type === layer.type) return read(baseline)
  return factoryDefault
}