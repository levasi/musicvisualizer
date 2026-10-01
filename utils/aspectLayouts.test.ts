import { describe, expect, it } from 'vitest'
import { createImageLayer, createShapeLayer, createTextLayer } from '@/types/layers'
import { DEFAULT_SETTINGS, type VisualizerSettings } from '@/types/visualizer'
import {
  applyAspectLayout,
  aspectHasStoredLayout,
  captureAspectLayout,
  pruneAspectLayouts,
  switchAspectRatio,
} from '@/utils/aspectLayouts'

function baseSettings(overrides?: Partial<VisualizerSettings>): VisualizerSettings {
  return {
    ...DEFAULT_SETTINGS,
    layers: [],
    aspectLayouts: {},
    ...overrides,
  }
}

describe('aspectLayouts', () => {
  it('is a no-op when switching to the same aspect', () => {
    const settings = baseSettings({
      aspectRatio: '16:9',
      layers: [createTextLayer({ id: 't1', offsetX: 0.2 })],
    })
    expect(switchAspectRatio(settings, '16:9')).toBe(settings)
  })

  it('seeds the target aspect from the current layout on first visit', () => {
    const layer = createShapeLayer({
      id: 's1',
      offsetX: 0.25,
      offsetY: -0.1,
      scale: 1.2,
      width: 0.5,
      height: 0.2,
    })
    const settings = baseSettings({
      aspectRatio: '16:9',
      layers: [layer],
    })

    const next = switchAspectRatio(settings, '9:16')

    expect(next.aspectRatio).toBe('9:16')
    expect(next.layers[0]).toMatchObject({
      offsetX: 0.25,
      offsetY: -0.1,
      scale: 1.2,
      width: 0.5,
      height: 0.2,
    })
    expect(next.aspectLayouts['16:9']?.layers.s1).toMatchObject({
      offsetX: 0.25,
      offsetY: -0.1,
      scale: 1.2,
    })
    expect(next.aspectLayouts['9:16']?.layers.s1).toMatchObject({
      offsetX: 0.25,
      offsetY: -0.1,
      scale: 1.2,
    })
  })

  it('restores a previous aspect layout on the second switch', () => {
    const layer = createTextLayer({
      id: 't1',
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      fontSize: 48,
    })
    let settings = baseSettings({
      aspectRatio: '16:9',
      layers: [layer],
    })

    settings = switchAspectRatio(settings, '9:16')
    settings = {
      ...settings,
      layers: settings.layers.map((entry) =>
        entry.id === 't1'
          ? { ...entry, offsetX: 0.4, offsetY: -0.3, scale: 0.8, fontSize: 32 }
          : entry,
      ),
    }

    const restored = switchAspectRatio(settings, '16:9')

    expect(restored.aspectRatio).toBe('16:9')
    expect(restored.layers[0]).toMatchObject({
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      fontSize: 48,
    })
    expect(restored.aspectLayouts['9:16']?.layers.t1).toMatchObject({
      offsetX: 0.4,
      offsetY: -0.3,
      scale: 0.8,
      fontSize: 32,
    })
  })

  it('stores shape corner radius and stroke width per aspect', () => {
    const layer = createShapeLayer({
      id: 's1',
      cornerRadius: 16,
      strokeWidth: 4,
    })
    let settings = baseSettings({
      aspectRatio: '16:9',
      layers: [layer],
    })

    settings = switchAspectRatio(settings, '1:1')
    settings = {
      ...settings,
      layers: settings.layers.map((entry) =>
        entry.id === 's1'
          ? { ...entry, cornerRadius: 40, strokeWidth: 12 }
          : entry,
      ),
    }

    const restored = switchAspectRatio(settings, '16:9')
    expect(restored.layers[0]).toMatchObject({
      cornerRadius: 16,
      strokeWidth: 4,
    })
    expect(restored.aspectLayouts['1:1']?.layers.s1).toMatchObject({
      cornerRadius: 40,
      strokeWidth: 12,
    })
  })

  it('stores image flip H/V per aspect', () => {
    const layer = createImageLayer({
      id: 'img1',
      flipH: false,
      flipV: true,
    })
    let settings = baseSettings({
      aspectRatio: '16:9',
      layers: [layer],
    })

    settings = switchAspectRatio(settings, '9:16')
    settings = {
      ...settings,
      layers: settings.layers.map((entry) =>
        entry.id === 'img1' ? { ...entry, flipH: true, flipV: false } : entry,
      ),
    }

    const restored = switchAspectRatio(settings, '16:9')
    expect(restored.layers[0]).toMatchObject({ flipH: false, flipV: true })
    expect(restored.aspectLayouts['9:16']?.layers.img1).toMatchObject({
      flipH: true,
      flipV: false,
    })
  })

  it('skips missing layer IDs and keeps new layers unchanged', () => {
    const oldOnly = createTextLayer({ id: 'old', offsetX: 0.5 })
    const snapshot = captureAspectLayout(
      baseSettings({ layers: [oldOnly], aspectRatio: '16:9' }),
    )

    const shared = createTextLayer({ id: 'shared', offsetX: 0.1, offsetY: 0.2 })
    const newer = createShapeLayer({ id: 'new', offsetX: -0.5, width: 0.4, height: 0.3 })
    const withBoth = baseSettings({
      aspectRatio: '9:16',
      layers: [
        { ...shared, offsetX: 0.9 },
        newer,
      ],
      aspectLayouts: {
        '16:9': {
          layers: {
            old: snapshot.layers.old!,
            shared: { offsetX: 0.1, offsetY: 0.2, scale: 1, fontSize: 48 },
          },
        },
      },
    })

    const applied = applyAspectLayout(withBoth, withBoth.aspectLayouts['16:9']!)

    expect(applied.layers.find((l) => l.id === 'shared')).toMatchObject({
      offsetX: 0.1,
      offsetY: 0.2,
    })
    expect(applied.layers.find((l) => l.id === 'new')).toMatchObject({
      offsetX: -0.5,
      width: 0.4,
      height: 0.3,
    })
    expect(applied.layers.some((l) => l.id === 'old')).toBe(false)
  })

  it('prunes deleted layer IDs from stored layouts', () => {
    const layouts = pruneAspectLayouts(
      {
        '16:9': {
          layers: {
            keep: { offsetX: 0, offsetY: 0, scale: 1 },
            gone: { offsetX: 1, offsetY: 1, scale: 2 },
          },
        },
      },
      ['keep'],
    )

    expect(layouts['16:9']?.layers).toEqual({
      keep: { offsetX: 0, offsetY: 0, scale: 1 },
    })
  })

  it('reports when a non-empty layout is stored', () => {
    expect(aspectHasStoredLayout({}, '16:9')).toBe(false)
    expect(
      aspectHasStoredLayout(
        { '9:16': { layers: { a: { offsetX: 0, offsetY: 0, scale: 1 } } } },
        '9:16',
      ),
    ).toBe(true)
  })
})
