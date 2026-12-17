// @vitest-environment jsdom
import 'pixi.js/events'
import { Container, EventBoundary, type FederatedPointerEvent } from 'pixi.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PixiTextLayerTransform, type SelectableLayerTransform } from './PixiTextLayerTransform'

const viewport = { width: 800, height: 600 }
let transform: PixiTextLayerTransform | null = null

function setup(layers: Record<string, SelectableLayerTransform>) {
  const stage = new Container()
  const onTransform = vi.fn()
  const selected = Object.keys(layers)
  // Each layer is a 100×100 box around its offset position.
  const boundsOf = (id: string) => ({
    x: 400 + (layers[id]!.offsetX ?? 0) * 400 - 50,
    y: 300 - (layers[id]!.offsetY ?? 0) * 300 - 50,
    width: 100,
    height: 100,
  })
  transform = new PixiTextLayerTransform(stage)
  transform.configureResolvers({
    getSelectedLayerId: () => selected[selected.length - 1] ?? null,
    getSelectedLayerIds: () => selected,
    getSelectionCenter: () => null,
    getSelectionBounds: boundsOf,
    getLayer: (id) => layers[id] ?? null,
    getViewport: () => viewport,
  })
  transform.setEnabled(true, { onSelect: vi.fn(), onTransform })
  const boxes = selected.map(boundsOf)
  const x = Math.min(...boxes.map((b) => b.x))
  const y = Math.min(...boxes.map((b) => b.y))
  transform.updateOverlay({
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  })
  const root = stage.children[0]!
  root.sortChildren()
  const hit = (px: number, py: number) => new EventBoundary(stage).hitTest(px, py)
  const press = (px: number, py: number) =>
    hit(px, py)?.emit('pointerdown', {
      button: 0,
      pointerId: 1,
      global: { x: px, y: py },
      stopPropagation: () => {},
    } as unknown as FederatedPointerEvent)
  const send = (type: string, px: number, py: number, shiftKey = false) => {
    const event = new MouseEvent(type, { clientX: px, clientY: py, shiftKey })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    window.dispatchEvent(event)
  }
  return { hit, press, send, onTransform }
}

afterEach(() => {
  transform?.dispose()
  transform = null
})

describe('PixiTextLayerTransform corner rotation', () => {
  it('shows resize on the corner, rotate just outside it, and nothing inside the box', () => {
    const { hit } = setup({ a: { type: 'stars', rotation: 0 } })
    expect(hit(350, 250)?.cursor).toBe('nwse-resize')
    expect(hit(333, 233)?.cursor).toContain('grab')
    expect(hit(372, 272)).toBeNull()
  })

  it('rotates with the pointer and commits once on release', () => {
    const { press, send, onTransform } = setup({ a: { type: 'stars', rotation: 10 } })
    press(333, 233) // up-left of the center (400, 300)
    send('pointermove', 467, 233) // a quarter turn clockwise
    expect(transform!.getDragPreview('a')).toEqual({ rotation: 100 })
    expect(onTransform).not.toHaveBeenCalled()
    send('pointerup', 467, 233)
    expect(onTransform.mock.calls).toEqual([['a', { rotation: 100 }]])
  })

  it('snaps to 15 degree steps with Shift', () => {
    const { press, send } = setup({ a: { type: 'stars', rotation: 10 } })
    press(333, 233)
    send('pointermove', 467, 233, true)
    expect((transform!.getDragPreview('a')!.rotation ?? 1) % 15).toBe(0)
  })

  it('turns several layers around the middle of the selection', () => {
    const { press, send } = setup({
      a: { type: 'stars', offsetX: -0.25, offsetY: 0 },
      b: { type: 'text', offsetX: 0.25, offsetY: 0 },
    })
    press(232, 232)
    send('pointermove', 468, 132) // a quarter turn clockwise around (400, 300)
    const a = transform!.getDragPreview('a')!
    expect(a.rotation).toBe(90)
    expect(a.offsetX).toBeCloseTo(0)
    expect(a.offsetY).toBeCloseTo(100 / 300)
    expect(transform!.getDragPreview('b')!.rotation).toBe(270)
  })

  it('does not offer rotation for locked layers', () => {
    const { hit } = setup({ a: { type: 'stars', locked: true } })
    expect(hit(333, 233)).toBeNull()
  })
})
