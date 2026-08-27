import { describe, expect, it } from 'vitest'
import {
  ASPECT_RATIO_OPTIONS,
  aspectRatioToCss,
  aspectRatioToParts,
  isAspectRatio,
} from '@/utils/aspectRatio'

describe('aspect ratios', () => {
  it('accepts the studio frame options', () => {
    expect(ASPECT_RATIO_OPTIONS.map((option) => option.value)).toEqual(['9:16', '16:9', '1:1'])
    expect(isAspectRatio('16:9')).toBe(true)
    expect(isAspectRatio('4:3')).toBe(false)
  })

  it('converts ratios to CSS and numeric parts', () => {
    expect(aspectRatioToCss('9:16')).toBe('9 / 16')
    expect(aspectRatioToCss('1:1')).toBe('1 / 1')
    expect(aspectRatioToCss('16:9')).toBe('16 / 9')
    expect(aspectRatioToParts('9:16')).toEqual({ w: 9, h: 16 })
  })
})
