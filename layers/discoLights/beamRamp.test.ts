import { describe, expect, it } from 'vitest'
import { RAMP_END_PAD, RAMP_TEXELS, beamCrossSection, beamRampMatrix } from './Renderer'

describe('beamRampMatrix', () => {
  const ox = 120
  const oy = -300
  const angle = 1.9
  const length = 1500
  const ux = Math.cos(angle)
  const uy = Math.sin(angle)
  const texelAt = (x: number, y: number) =>
    beamRampMatrix(ox, oy, angle, length).invert().apply({ x, y }).x

  it('puts the lens on the first texel and the far end on the transparent padding', () => {
    expect(texelAt(ox, oy)).toBeCloseTo(0.5)
    expect(texelAt(ox + ux * length, oy + uy * length)).toBeCloseTo(RAMP_TEXELS - RAMP_END_PAD)
  })

  it('keeps the same texel across the beam width', () => {
    const midX = ox + ux * length * 0.5
    const midY = oy + uy * length * 0.5
    expect(texelAt(midX - uy * 200, midY + ux * 200)).toBeCloseTo(texelAt(midX, midY))
  })
})

describe('beamCrossSection', () => {
  it('peaks at the center line and fades to almost nothing at the cone edge', () => {
    const center = beamCrossSection(0)
    expect(center.color + center.white).toBeCloseTo(0.63)
    const edge = beamCrossSection(1)
    expect(edge.color + edge.white).toBeLessThan(0.01)
  })

  it('whitens only near the center line, about as much as the old strip-built beams', () => {
    expect(beamCrossSection(0).white).toBeGreaterThan(0.03)
    expect(beamCrossSection(0).white).toBeLessThan(0.04)
    expect(beamCrossSection(0.5).white).toBe(0)
  })
})
