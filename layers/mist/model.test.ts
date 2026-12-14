import { describe, expect, it } from 'vitest'
import {
  MIST_LAYER_DEFAULTS,
  MIST_PARAM_RANGES,
  createMistLayer,
  isMistAtFactoryDefaults,
  resetMistToFactory,
} from '@/layers/mist/model'

describe('mist layer model', () => {
  it('keeps every numeric default inside its range', () => {
    for (const [key, range] of Object.entries(MIST_PARAM_RANGES)) {
      const value = MIST_LAYER_DEFAULTS[key as keyof typeof MIST_LAYER_DEFAULTS] as number
      expect(value, key).toBeGreaterThanOrEqual(range.min)
      expect(value, key).toBeLessThanOrEqual(range.max)
    }
  })

  it('creates a layer at factory defaults', () => {
    const layer = createMistLayer()
    expect(layer.type).toBe('mist')
    expect(isMistAtFactoryDefaults(layer)).toBe(true)
  })

  it('clamps out-of-range values', () => {
    const layer = createMistLayer({ density: 5, wind: -3, thickness: 9 })
    expect(layer.density).toBe(1)
    expect(layer.wind).toBe(-1)
    expect(layer.thickness).toBe(2)
  })

  it('resets to factory while keeping id and name', () => {
    const layer = createMistLayer({ name: 'Fog bank', height: 0.9 })
    const reset = resetMistToFactory(layer)
    expect(reset.id).toBe(layer.id)
    expect(reset.name).toBe('Fog bank')
    expect(reset.height).toBe(MIST_LAYER_DEFAULTS.height)
  })
})
