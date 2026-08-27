import { describe, expect, it } from 'vitest'
import { toColorInputValue } from '@/utils/colorInput'

describe('toColorInputValue', () => {
  it('keeps #rrggbb and strips alpha from #rrggbbaa', () => {
    expect(toColorInputValue('#4f8f0e')).toBe('#4f8f0e')
    expect(toColorInputValue('#4F8F0Eaa')).toBe('#4F8F0E')
  })

  it('falls back for transparent or invalid colors', () => {
    expect(toColorInputValue('transparent')).toBe('#000000')
    expect(toColorInputValue('lime')).toBe('#000000')
    expect(toColorInputValue(null, '#fffaf0')).toBe('#fffaf0')
  })
})
