import { describe, expect, it } from 'vitest'
import {
  isInRotateZone,
  pointerAngleDeg,
  rotationPatch,
  rotationStartOf,
  snapClockwiseTurn,
} from './layerRotation'

describe('rotationPatch', () => {
  it('turns every layer the way the pointer moves, whatever sign its renderer uses', () => {
    expect(rotationPatch({ type: 'waveform', value: 0 }, 30)).toEqual({ rotation: 30 })
    expect(rotationPatch({ type: 'text', value: 40 }, 30)).toEqual({ rotation: 10 })
    expect(rotationPatch({ type: 'object3d', value: 0 }, 30)).toEqual({ rotationZ: -30 })
  })

  it('stays within the range of the layer rotation slider', () => {
    expect(rotationPatch({ type: 'image', value: 0 }, 30)).toEqual({ rotation: 330 })
    expect(rotationPatch({ type: 'stars', value: 170 }, 30)).toEqual({ rotation: -160 })
    expect(rotationPatch({ type: 'circularBars', value: 350 }, 30)).toEqual({ rotation: 20 })
  })
})

describe('rotationStartOf', () => {
  it('reads the Z axis for 3D objects', () => {
    expect(rotationStartOf({ type: 'object3d', rotationZ: 12 })).toEqual({ type: 'object3d', value: 12 })
    expect(rotationStartOf({ type: 'text', rotation: 12 })).toEqual({ type: 'text', value: 12 })
  })
})

describe('snapClockwiseTurn', () => {
  it('lands on a multiple of 15 degrees even from an odd starting rotation', () => {
    for (const type of ['text', 'stars'] as const) {
      const start = { type, value: 7 }
      const { rotation } = rotationPatch(start, snapClockwiseTurn(start, 50))
      expect(Math.abs(rotation! % 15)).toBe(0)
    }
  })
})

describe('pointerAngleDeg', () => {
  it('grows clockwise on screen', () => {
    expect(pointerAngleDeg({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(0)
    expect(pointerAngleDeg({ x: 0, y: 0 }, { x: 0, y: 10 })).toBe(90)
  })
})

describe('isInRotateZone', () => {
  const viewport = { width: 800, height: 600 }

  it('covers the outside of a corner but not the inside of the box', () => {
    const box = { x: 200, y: 200, width: 100, height: 100 }
    expect(isInRotateZone(box, viewport, { x: 185, y: 185 })).toBe(true)
    expect(isInRotateZone(box, viewport, { x: 215, y: 215 })).toBe(false)
    expect(isInRotateZone(box, viewport, { x: 250, y: 190 })).toBe(false)
  })

  it('covers the inside when the corner is at the canvas edge', () => {
    const box = { x: 0, y: 0, width: 800, height: 600 }
    expect(isInRotateZone(box, viewport, { x: 18, y: 18 })).toBe(true)
    expect(isInRotateZone(box, viewport, { x: 400, y: 300 })).toBe(false)
  })
})
