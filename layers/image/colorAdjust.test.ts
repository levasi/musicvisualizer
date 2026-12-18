import { describe, expect, it } from 'vitest'
import {
  buildImageColorMatrix,
  IDENTITY_COLOR_MATRIX,
  isColorAdjustNeutral,
  type ImageColorAdjust,
} from '@/layers/image/colorAdjust'

const NEUTRAL: ImageColorAdjust = { brightness: 0, contrast: 0, saturation: 0, hue: 0 }

/** Apply a 4×5 matrix to an opaque RGB colour (0–1 channels). */
function apply(m: number[], [r, g, b]: [number, number, number]): [number, number, number] {
  const row = (i: number) => m[i * 5]! * r + m[i * 5 + 1]! * g + m[i * 5 + 2]! * b + m[i * 5 + 3]! + m[i * 5 + 4]!
  return [row(0), row(1), row(2)]
}

function expectColor(actual: [number, number, number], expected: [number, number, number]) {
  actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i]!, 4))
}

describe('buildImageColorMatrix', () => {
  it('is the identity when every value is 0', () => {
    expect(buildImageColorMatrix(NEUTRAL)).toEqual([...IDENTITY_COLOR_MATRIX])
    expect(isColorAdjustNeutral(NEUTRAL)).toBe(true)
  })

  it('scales brightness from black to double', () => {
    expectColor(apply(buildImageColorMatrix({ ...NEUTRAL, brightness: -1 }), [0.4, 0.5, 0.6]), [0, 0, 0])
    expectColor(apply(buildImageColorMatrix({ ...NEUTRAL, brightness: 0.5 }), [0.2, 0.4, 0.6]), [0.3, 0.6, 0.9])
  })

  it('pivots contrast around mid-gray', () => {
    const flat = buildImageColorMatrix({ ...NEUTRAL, contrast: -1 })
    expectColor(apply(flat, [0.1, 0.9, 0.3]), [0.5, 0.5, 0.5])
    const strong = buildImageColorMatrix({ ...NEUTRAL, contrast: 1 })
    expectColor(apply(strong, [0.5, 0.75, 0.25]), [0.5, 1, 0])
  })

  it('turns the image gray at saturation -1 and keeps its luma', () => {
    const gray = apply(buildImageColorMatrix({ ...NEUTRAL, saturation: -1 }), [1, 0, 0])
    expectColor(gray, [0.2126, 0.2126, 0.2126])
  })

  it('leaves grays unchanged under hue rotation and cycles at 360 degrees', () => {
    expectColor(apply(buildImageColorMatrix({ ...NEUTRAL, hue: 90 }), [0.4, 0.4, 0.4]), [0.4, 0.4, 0.4])
    const full = buildImageColorMatrix({ ...NEUTRAL, hue: 360 })
    expectColor(apply(full, [0.9, 0.2, 0.1]), [0.9, 0.2, 0.1])
  })

  it('applies brightness before contrast', () => {
    // 0.25 brightened ×2 → 0.5, which contrast leaves at mid-gray.
    const m = buildImageColorMatrix({ ...NEUTRAL, brightness: 1, contrast: 1 })
    expectColor(apply(m, [0.25, 0.25, 0.25]), [0.5, 0.5, 0.5])
  })

  it('treats tiny animation residue as neutral', () => {
    expect(isColorAdjustNeutral({ brightness: 1e-6, contrast: 0, saturation: -1e-6, hue: 0 })).toBe(true)
    expect(isColorAdjustNeutral({ ...NEUTRAL, hue: 5 })).toBe(false)
  })
})
