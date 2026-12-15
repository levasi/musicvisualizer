import { describe, expect, it } from 'vitest'
import { createTextLayer } from '@/types/layers'
import { createImageLayer, type ImageLayer } from '@/layers/image/model'
import {
  BPM_AUDIO_DRIVE,
  DEFAULT_PARAM_AUDIO,
  DEFAULT_PARAM_TIMELINE,
} from '@/types/layerParamModulation'
import { createEmptyReactive } from '@/features/audio/audioAnalysis'
import {
  applyAnimatedParams,
  enforceExclusiveParamDriver,
  normalizeLayerParamModulations,
  paramModulationDriver,
  patchSharedParamFields,
  resolveParamModulation,
  setParamModulationDriver,
} from '@/layers/shared/layerParamModulation'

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

describe('applyAnimatedParams', () => {
  const audio = { ...createEmptyReactive(), time: 0.5 }

  function bpmGrainLayer(amount: number) {
    return createImageLayer({
      filmGrain: 0.05,
      paramModulations: {
        filmGrain: {
          audio: {
            ...DEFAULT_PARAM_AUDIO,
            enabled: true,
            drives: [BPM_AUDIO_DRIVE],
            easing: 'linear',
            amount,
          },
          timeline: { ...DEFAULT_PARAM_TIMELINE },
        },
      },
    })
  }

  it('swings a flagged range param within its range', () => {
    // 60 BPM, 1/4, t = 0.5s → wave peak (1) → +half the 0–0.2 range.
    const out = applyAnimatedParams(bpmGrainLayer(1), audio, 0.5, 1, [], null, 60)
    expect((out as ImageLayer).filmGrain).toBeCloseTo(0.05 + 0.2 * 0.5)
  })

  it('clamps to the range max', () => {
    const out = applyAnimatedParams(bpmGrainLayer(2), audio, 0.5, 1, [], null, 60)
    expect((out as ImageLayer).filmGrain).toBe(0.2)
  })

  it('leaves the param untouched when no project BPM is set', () => {
    const out = applyAnimatedParams(bpmGrainLayer(1), audio, 0.5, 1, [], null, 0)
    expect((out as ImageLayer).filmGrain).toBeCloseTo(0.05)
  })

  it('returns the same layer when nothing animates', () => {
    const layer = createImageLayer({ filmGrain: 0.05 })
    expect(applyAnimatedParams(layer, audio, 0.5, 1, [], null, 60)).toBe(layer)
  })
})
