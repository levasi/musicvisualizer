import { describe, expect, it } from 'vitest'
import { applyEasing, easingToBipolar } from '@/utils/easing'

describe('applyEasing', () => {
  it('keeps linear at the endpoints and midpoint', () => {
    expect(applyEasing(0, 'linear')).toBe(0)
    expect(applyEasing(1, 'linear')).toBe(1)
    expect(applyEasing(0.5, 'linear')).toBeCloseTo(0.5)
  })

  it('easeOutQuad stays ahead of linear in the first half', () => {
    expect(applyEasing(0.5, 'easeOutQuad')).toBeGreaterThan(0.5)
  })

  it('clamps out-of-range progress', () => {
    expect(applyEasing(-1, 'linear')).toBe(0)
    expect(applyEasing(2, 'easeInCubic')).toBe(1)
  })
})

describe('easingToBipolar', () => {
  it('maps 0–1 onto -1…1', () => {
    expect(easingToBipolar(0)).toBe(-1)
    expect(easingToBipolar(0.5)).toBe(0)
    expect(easingToBipolar(1)).toBe(1)
  })
})
