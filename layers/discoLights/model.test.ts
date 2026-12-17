import { describe, expect, it } from 'vitest'
import {
  DISCO_LIGHTS_LAYER_DEFAULTS,
  DISCO_LIGHTS_PARAM_RANGES,
  createDiscoLightsLayer,
  discoLightsLayersMatch,
  isDiscoLightsAtFactoryDefaults,
  resetDiscoLightsToFactory,
} from '@/layers/discoLights/model'

describe('disco lights model', () => {
  it('creates a layer at factory defaults', () => {
    const layer = createDiscoLightsLayer()
    expect(layer.type).toBe('discoLights')
    expect(isDiscoLightsAtFactoryDefaults(layer)).toBe(true)
  })

  it('keeps numeric defaults inside their ranges', () => {
    for (const [key, range] of Object.entries(DISCO_LIGHTS_PARAM_RANGES)) {
      const value = DISCO_LIGHTS_LAYER_DEFAULTS[key as keyof typeof DISCO_LIGHTS_LAYER_DEFAULTS]
      expect(value, key).toBeGreaterThanOrEqual(range.min)
      expect(value, key).toBeLessThanOrEqual(range.max)
    }
  })

  it('clamps out-of-range values, rounds count and rejects unknown color modes', () => {
    const layer = createDiscoLightsLayer({
      count: 40.6,
      speed: 3,
      sweep: -1,
      colorMode: 'neon' as never,
    })
    expect(layer.count).toBe(12)
    expect(layer.speed).toBe(1)
    expect(layer.sweep).toBe(0)
    expect(layer.colorMode).toBe(DISCO_LIGHTS_LAYER_DEFAULTS.colorMode)
  })

  it('resets to factory while keeping id and name', () => {
    const edited = createDiscoLightsLayer({ name: 'Club', count: 3, colorMode: 'custom' })
    const reset = resetDiscoLightsToFactory(edited)
    expect(reset.id).toBe(edited.id)
    expect(reset.name).toBe('Club')
    expect(isDiscoLightsAtFactoryDefaults(reset)).toBe(true)
    expect(discoLightsLayersMatch(edited, reset)).toBe(false)
  })
})
