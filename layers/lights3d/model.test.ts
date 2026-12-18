import { describe, expect, it } from 'vitest'
import {
  LIGHTS3D_LAYER_DEFAULTS,
  LIGHTS3D_PARAM_RANGES,
  createLights3DLayer,
  isLights3DAtFactoryDefaults,
  lights3dLayersMatch,
  resetLights3DToFactory,
} from '@/layers/lights3d/model'

describe('lights 3d layer model', () => {
  it('keeps every numeric default inside its range', () => {
    for (const [key, range] of Object.entries(LIGHTS3D_PARAM_RANGES)) {
      const value = LIGHTS3D_LAYER_DEFAULTS[key as keyof typeof LIGHTS3D_LAYER_DEFAULTS] as number
      expect(value, key).toBeGreaterThanOrEqual(range.min)
      expect(value, key).toBeLessThanOrEqual(range.max)
    }
  })

  it('creates a layer at factory defaults', () => {
    const layer = createLights3DLayer()
    expect(layer.type).toBe('lights3d')
    expect(isLights3DAtFactoryDefaults(layer)).toBe(true)
  })

  it('clamps numbers, rounds the light count and rejects unknown enums', () => {
    const layer = createLights3DLayer({
      count: 9.4,
      intensity: -2,
      glow: 4,
      lightType: 'laser' as never,
      colorMode: 'neon' as never,
    })
    expect(layer.count).toBe(6)
    expect(createLights3DLayer({ count: 2.6 }).count).toBe(3)
    expect(layer.intensity).toBe(0)
    expect(layer.glow).toBe(1)
    expect(layer.lightType).toBe(LIGHTS3D_LAYER_DEFAULTS.lightType)
    expect(layer.colorMode).toBe(LIGHTS3D_LAYER_DEFAULTS.colorMode)
  })

  it('keeps a valid light type', () => {
    expect(createLights3DLayer({ lightType: 'rectArea' }).lightType).toBe('rectArea')
  })

  it('defaults the stage to wall + floor and keeps a valid stage', () => {
    expect(createLights3DLayer().stage).toBe('full')
    expect(createLights3DLayer({ stage: 'none' }).stage).toBe('none')
    expect(createLights3DLayer({ stage: 'floating' as never }).stage).toBe('full')
  })

  it('resets to factory while keeping id and name', () => {
    const layer = createLights3DLayer({ name: 'Stage wash', lightType: 'point', gloss: 0.9 })
    const reset = resetLights3DToFactory(layer)
    expect(reset.id).toBe(layer.id)
    expect(reset.name).toBe('Stage wash')
    expect(reset.lightType).toBe(LIGHTS3D_LAYER_DEFAULTS.lightType)
    expect(lights3dLayersMatch(reset, createLights3DLayer())).toBe(true)
  })
})
