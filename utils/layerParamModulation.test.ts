import { describe, expect, it } from 'vitest'
import { createTextLayer } from '@/types/layers'
import {
  DEFAULT_PARAM_AUDIO,
  DEFAULT_PARAM_TIMELINE,
} from '@/types/layerParamModulation'
import {
  enforceExclusiveParamDriver,
  normalizeLayerParamModulations,
  paramModulationDriver,
  patchSharedParamFields,
  resolveParamModulation,
  setParamModulationDriver,
} from '@/utils/layerParamModulation'

describe('param modulation drivers', () => {
  it('prefers audio when both bindings were enabled', () => {
    expect(
      paramModulationDriver({
        audio: { ...DEFAULT_PARAM_AUDIO, enabled: true },
        timeline: { ...DEFAULT_PARAM_TIMELINE, enabled: true },
      }),
    ).toBe('audio')
  })

  it('enforces a single enabled driver', () => {
    const exclusive = enforceExclusiveParamDriver({
      audio: { ...DEFAULT_PARAM_AUDIO, enabled: true, amount: 1.5 },
      timeline: { ...DEFAULT_PARAM_TIMELINE, enabled: true, amount: 0.2 },
    })
    expect(exclusive.audio?.enabled).toBe(true)
    expect(exclusive.timeline?.enabled).toBe(false)
  })

  it('mirrors shared fields across both bindings', () => {
    const next = patchSharedParamFields(
      {
        audio: { ...DEFAULT_PARAM_AUDIO, enabled: true },
        timeline: { ...DEFAULT_PARAM_TIMELINE, enabled: false },
      },
      { amount: 1.75, frequency: 2, reverse: true, easing: 'easeIn' },
    )
    expect(next.audio).toMatchObject({
      amount: 1.75,
      frequency: 2,
      reverse: true,
      easing: 'easeIn',
    })
    expect(next.timeline).toMatchObject({
      amount: 1.75,
      frequency: 2,
      reverse: true,
      easing: 'easeIn',
    })
  })

  it('copies shared fields when switching driver', () => {
    const next = setParamModulationDriver(
      {
        audio: {
          ...DEFAULT_PARAM_AUDIO,
          enabled: true,
          amount: 1.4,
          frequency: 3,
          reverse: true,
        },
        timeline: { ...DEFAULT_PARAM_TIMELINE, enabled: false },
      },
      'timeline',
    )
    expect(next.audio?.enabled).toBe(false)
    expect(next.timeline).toMatchObject({
      enabled: true,
      amount: 1.4,
      frequency: 3,
      reverse: true,
    })
  })

  it('normalizes stored dual-enabled mods to exclusive audio', () => {
    const normalized = normalizeLayerParamModulations('text', {
      scale: {
        audio: { ...DEFAULT_PARAM_AUDIO, enabled: true },
        timeline: { ...DEFAULT_PARAM_TIMELINE, enabled: true },
      },
    })
    expect(normalized?.scale?.audio?.enabled).toBe(true)
    expect(normalized?.scale?.timeline?.enabled).toBe(false)
  })

  it('resolves layer mods with exclusive driver', () => {
    const layer = createTextLayer({
      id: 't1',
      paramModulations: {
        opacity: {
          audio: { ...DEFAULT_PARAM_AUDIO, enabled: true, drives: ['kick'] },
          timeline: { ...DEFAULT_PARAM_TIMELINE, enabled: true },
        },
      },
    })
    const resolved = resolveParamModulation(layer, 'opacity')
    expect(paramModulationDriver(resolved)).toBe('audio')
    expect(resolved.timeline?.enabled).toBe(false)
  })
})
