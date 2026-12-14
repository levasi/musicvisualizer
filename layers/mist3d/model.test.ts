import { describe, expect, it } from 'vitest'
import {
  MIST3D_LAYER_DEFAULTS,
  MIST3D_PARAM_RANGES,
  createMist3DLayer,
  isMist3DAtFactoryDefaults,
  resetMist3DToFactory,
} from '@/layers/mist3d/model'

describe('mist 3d layer model', () => {
  it('keeps every numeric default inside its range', () => {
    for (const [key, range] of Object.entries(MIST3D_PARAM_RANGES)) {
      const value = MIST3D_LAYER_DEFAULTS[key as keyof typeof MIST3D_LAYER_DEFAULTS] as number
      expect(value, key).toBeGreaterThanOrEqual(range.min)
      expect(value, key).toBeLessThanOrEqual(range.max)
    }
  })

  it('creates a layer at factory defaults', () => {
    const layer = createMist3DLayer()
    expect(layer.type).toBe('mist3d')
    expect(isMist3DAtFactoryDefaults(layer)).toBe(true)
  })

  it('clamps out-of-range values', () => {
    const layer = createMist3DLayer({ density: 5, wind: -3, thickness: 9 })
    expect(layer.density).toBe(1)
    expect(layer.wind).toBe(-1)
    expect(layer.thickness).toBe(2)
  })

  it('resets to factory while keeping id and name', () => {
    const layer = createMist3DLayer({ name: 'Fog bank', height: 0.9 })
    const reset = resetMist3DToFactory(layer)
    expect(reset.id).toBe(layer.id)
    expect(reset.name).toBe('Fog bank')
    expect(reset.height).toBe(MIST3D_LAYER_DEFAULTS.height)
  })
})
