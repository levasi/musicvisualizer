import { describe, expect, it } from 'vitest'
import { createDisplayValueMap, parseDisplayNumber } from '@/components/ui/rangeDisplayValue'

describe('parseDisplayNumber', () => {
  it('reads the number out of formatted text', () => {
    expect(parseDisplayNumber('35%')).toBe(35)
    expect(parseDisplayNumber('−12px')).toBe(-12)
    expect(parseDisplayNumber('+0.25')).toBe(0.25)
    expect(parseDisplayNumber('abc')).toBeNull()
  })
})

describe('createDisplayValueMap', () => {
  it('maps a typed percentage back to the 0–1 value', () => {
    const map = createDisplayValueMap((v) => `${Math.round(v * 100)}%`, 0, 1)
    expect(map?.fromText('50')).toBeCloseTo(0.5)
    expect(map?.fromText('75%')).toBeCloseTo(0.75)
  })

  it('keeps identity formats as-is', () => {
    const map = createDisplayValueMap((v) => `${Math.round(v)}°`, 0, 360)
    expect(map?.fromText('90')).toBeCloseTo(90)
  })

  it('refuses non-linear formats', () => {
    const logHz = (t: number) => `${Math.round(20 * 1000 ** t)} Hz`
    expect(createDisplayValueMap(logHz, 0, 1)).toBeNull()
  })
})
