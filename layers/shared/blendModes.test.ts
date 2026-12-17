import { describe, expect, it } from 'vitest'
import {
  isAdvancedLayerBlendMode,
  LAYER_BLEND_MODE_GROUPS,
  resolveLayerBlendMode,
} from '@/layers/shared/blendModes'
import { normalizeVisualizerSettings } from '@/features/project/projectSettings'
import { createShapeLayer } from '@/layers/shape/model'
import { isLayerAtFactoryDefaults } from '@/layers/shared/layerResetBaseline'

describe('layer blend modes', () => {
  it('falls back to normal for missing or unknown values', () => {
    expect(resolveLayerBlendMode(undefined)).toBe('normal')
    expect(resolveLayerBlendMode('dissolve')).toBe('normal')
    expect(resolveLayerBlendMode('overlay')).toBe('overlay')
  })

  it('marks only the GPU-native modes as not advanced', () => {
    const modes = LAYER_BLEND_MODE_GROUPS.flat().map((m) => m.value)
    expect(modes.filter((m) => !isAdvancedLayerBlendMode(m)).sort()).toEqual(
      ['add', 'multiply', 'normal', 'screen'],
    )
  })

  it('keeps a chosen mode through normalization and drops normal', () => {
    const overlay = { ...createShapeLayer(), blendMode: 'overlay' as const }
    const normal = { ...createShapeLayer(), blendMode: 'normal' as const }
    const bogus = { ...createShapeLayer(), blendMode: 'nope' as never }
    const { layers } = normalizeVisualizerSettings({ layers: [overlay, normal, bogus] })
    expect(layers[0]!.blendMode).toBe('overlay')
    expect('blendMode' in layers[1]!).toBe(false)
    expect('blendMode' in layers[2]!).toBe(false)
  })

  it('counts a non-normal blend mode as a change from factory defaults', () => {
    const layer = createShapeLayer()
    expect(isLayerAtFactoryDefaults(layer)).toBe(true)
    expect(isLayerAtFactoryDefaults({ ...layer, blendMode: 'screen' })).toBe(false)
  })
})
