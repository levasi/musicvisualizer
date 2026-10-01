import type { VisualizerLayer } from '~/types/layers'
import type {
  AspectLayoutSnapshot,
  AspectLayouts,
  AspectRatio,
  LayerAspectLayout,
  VisualizerSettings,
} from '~/types/visualizer'
import { isAspectRatio } from '~/utils/aspectRatio'

function readNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function readOptionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function readOptionalBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined
}

/** Extract layout fields from a single layer. */
export function captureLayerAspectLayout(layer: VisualizerLayer): LayerAspectLayout {
  const layout: LayerAspectLayout = {
    offsetX: readNumber((layer as { offsetX?: number }).offsetX, 0),
    offsetY: readNumber((layer as { offsetY?: number }).offsetY, 0),
    scale: readNumber((layer as { scale?: number }).scale, 1),
  }

  const scaleX = readOptionalNumber(layer.scaleX)
  if (scaleX !== undefined) layout.scaleX = scaleX
  const scaleY = readOptionalNumber(layer.scaleY)
  if (scaleY !== undefined) layout.scaleY = scaleY

  const rotation = readOptionalNumber((layer as { rotation?: number }).rotation)
  if (rotation !== undefined) layout.rotation = rotation

  if (layer.type === 'color' || layer.type === 'shape') {
    layout.width = readNumber(layer.width, 0.35)
    layout.height = readNumber(layer.height, 0.35)
  }

  if (layer.type === 'shape') {
    layout.cornerRadius = readNumber(layer.cornerRadius, 0)
    layout.strokeWidth = readNumber(layer.strokeWidth, 0)
  }

  if (layer.type === 'color') {
    layout.borderRadius = readNumber(layer.borderRadius, 0)
    layout.borderWidth = readNumber(layer.borderWidth, 0)
  }

  if (layer.type === 'text' || layer.type === 'timer') {
    layout.fontSize = readNumber(layer.fontSize, 48)
    layout.strokeWidth = readNumber(layer.strokeWidth, 0)
  }

  if (layer.type === 'image' || layer.type === 'video') {
    layout.flipH = layer.flipH === true
    layout.flipV = layer.flipV === true
  }

  if (layer.type === 'text3d' || layer.type === 'object3d') {
    layout.rotationX = readNumber(layer.rotationX, 0)
    layout.rotationY = readNumber(layer.rotationY, 0)
    layout.rotationZ = readNumber(layer.rotationZ, 0)
  }

  return layout
}

/** Snapshot the live composition for the current aspect. */
export function captureAspectLayout(settings: VisualizerSettings): AspectLayoutSnapshot {
  const layers: Record<string, LayerAspectLayout> = {}
  for (const layer of settings.layers ?? []) {
    layers[layer.id] = captureLayerAspectLayout(layer)
  }

  return {
    layers,
    circularSpectrum: {
      innerRadius: settings.circularSpectrum.innerRadius,
      maxBarLength: settings.circularSpectrum.maxBarLength,
    },
  }
}

function applyLayerAspectLayout(
  layer: VisualizerLayer,
  layout: LayerAspectLayout,
): VisualizerLayer {
  const next: Record<string, unknown> = {
    ...layer,
    offsetX: layout.offsetX,
    offsetY: layout.offsetY,
    scale: layout.scale,
  }

  if (layout.scaleX !== undefined) next.scaleX = layout.scaleX
  if (layout.scaleY !== undefined) next.scaleY = layout.scaleY
  if (layout.rotation !== undefined && 'rotation' in layer) next.rotation = layout.rotation

  if (
    (layer.type === 'color' || layer.type === 'shape')
    && layout.width !== undefined
    && layout.height !== undefined
  ) {
    next.width = layout.width
    next.height = layout.height
  }

  if (layer.type === 'shape') {
    if (layout.cornerRadius !== undefined) next.cornerRadius = layout.cornerRadius
    if (layout.strokeWidth !== undefined) next.strokeWidth = layout.strokeWidth
  }

  if (layer.type === 'color') {
    if (layout.borderRadius !== undefined) next.borderRadius = layout.borderRadius
    if (layout.borderWidth !== undefined) next.borderWidth = layout.borderWidth
  }

  if (layer.type === 'text' || layer.type === 'timer') {
    if (layout.fontSize !== undefined) next.fontSize = layout.fontSize
    if (layout.strokeWidth !== undefined) next.strokeWidth = layout.strokeWidth
  }

  if (layer.type === 'image' || layer.type === 'video') {
    if (layout.flipH !== undefined) next.flipH = layout.flipH
    if (layout.flipV !== undefined) next.flipV = layout.flipV
  }

  if (layer.type === 'text3d' || layer.type === 'object3d') {
    if (layout.rotationX !== undefined) next.rotationX = layout.rotationX
    if (layout.rotationY !== undefined) next.rotationY = layout.rotationY
    if (layout.rotationZ !== undefined) next.rotationZ = layout.rotationZ
  }

  return next as unknown as VisualizerLayer
}

/** Apply a stored layout onto matching layer IDs; leave unknown/new layers unchanged. */
export function applyAspectLayout(
  settings: VisualizerSettings,
  snapshot: AspectLayoutSnapshot,
): VisualizerSettings {
  const layers = (settings.layers ?? []).map((layer) => {
    const layout = snapshot.layers[layer.id]
    if (!layout) return layer
    return applyLayerAspectLayout(layer, layout)
  })

  let circularSpectrum = settings.circularSpectrum
  if (snapshot.circularSpectrum) {
    circularSpectrum = {
      ...circularSpectrum,
      innerRadius: snapshot.circularSpectrum.innerRadius,
      maxBarLength: snapshot.circularSpectrum.maxBarLength,
    }
  }

  return {
    ...settings,
    layers,
    circularSpectrum,
  }
}

/** Drop deleted layer IDs from every aspect snapshot. */
export function pruneAspectLayouts(
  layouts: AspectLayouts | undefined,
  layerIds: Iterable<string>,
): AspectLayouts {
  if (!layouts) return {}
  const keep = new Set(layerIds)
  const next: AspectLayouts = {}

  for (const [aspect, snapshot] of Object.entries(layouts) as [
    AspectRatio,
    AspectLayoutSnapshot | undefined,
  ][]) {
    if (!snapshot || !isAspectRatio(aspect)) continue
    const layers: Record<string, LayerAspectLayout> = {}
    for (const [id, layout] of Object.entries(snapshot.layers)) {
      if (!keep.has(id)) continue
      layers[id] = layout
    }
    next[aspect] = {
      layers,
      ...(snapshot.circularSpectrum
        ? { circularSpectrum: { ...snapshot.circularSpectrum } }
        : {}),
    }
  }

  return next
}

/** True when a non-active aspect has a stored composition snapshot. */
export function aspectHasStoredLayout(
  layouts: AspectLayouts | undefined,
  aspect: AspectRatio,
): boolean {
  const snapshot = layouts?.[aspect]
  if (!snapshot) return false
  return Object.keys(snapshot.layers).length > 0 || snapshot.circularSpectrum != null
}

/**
 * Save the live layout for the current aspect, switch ratio, then restore or
 * seed the target aspect (first visit copies the current composition).
 */
export function switchAspectRatio(
  settings: VisualizerSettings,
  nextAspect: AspectRatio,
): VisualizerSettings {
  if (settings.aspectRatio === nextAspect) return settings

  const currentLayout = captureAspectLayout(settings)
  const prevLayouts = settings.aspectLayouts ?? {}
  const existingTarget = prevLayouts[nextAspect]

  const aspectLayouts: AspectLayouts = {
    ...prevLayouts,
    [settings.aspectRatio]: currentLayout,
  }

  if (existingTarget) {
    const applied = applyAspectLayout(
      { ...settings, aspectRatio: nextAspect, aspectLayouts },
      existingTarget,
    )
    return applied
  }

  // First visit: seed from the composition we just left.
  aspectLayouts[nextAspect] = currentLayout
  return {
    ...settings,
    aspectRatio: nextAspect,
    aspectLayouts,
  }
}

/** Normalize a raw aspectLayouts blob from disk / partial patches. */
export function normalizeAspectLayouts(
  input: unknown,
  layerIds: Iterable<string>,
): AspectLayouts {
  if (!input || typeof input !== 'object') return {}

  const raw = input as Partial<Record<string, unknown>>
  const keep = new Set(layerIds)
  const next: AspectLayouts = {}

  for (const [key, value] of Object.entries(raw)) {
    if (!isAspectRatio(key) || !value || typeof value !== 'object') continue
    const snap = value as { layers?: unknown; circularSpectrum?: unknown }
    const layersIn = snap.layers && typeof snap.layers === 'object'
      ? (snap.layers as Record<string, unknown>)
      : {}
    const layers: Record<string, LayerAspectLayout> = {}

    for (const [id, layoutRaw] of Object.entries(layersIn)) {
      if (!keep.has(id) || !layoutRaw || typeof layoutRaw !== 'object') continue
      const layout = layoutRaw as Record<string, unknown>
      const entry: LayerAspectLayout = {
        offsetX: readNumber(layout.offsetX, 0),
        offsetY: readNumber(layout.offsetY, 0),
        scale: readNumber(layout.scale, 1),
      }
      const scaleX = readOptionalNumber(layout.scaleX)
      if (scaleX !== undefined) entry.scaleX = scaleX
      const scaleY = readOptionalNumber(layout.scaleY)
      if (scaleY !== undefined) entry.scaleY = scaleY
      const rotation = readOptionalNumber(layout.rotation)
      if (rotation !== undefined) entry.rotation = rotation
      const width = readOptionalNumber(layout.width)
      if (width !== undefined) entry.width = width
      const height = readOptionalNumber(layout.height)
      if (height !== undefined) entry.height = height
      const fontSize = readOptionalNumber(layout.fontSize)
      if (fontSize !== undefined) entry.fontSize = fontSize
      const cornerRadius = readOptionalNumber(layout.cornerRadius)
      if (cornerRadius !== undefined) entry.cornerRadius = cornerRadius
      const strokeWidth = readOptionalNumber(layout.strokeWidth)
      if (strokeWidth !== undefined) entry.strokeWidth = strokeWidth
      const borderRadius = readOptionalNumber(layout.borderRadius)
      if (borderRadius !== undefined) entry.borderRadius = borderRadius
      const borderWidth = readOptionalNumber(layout.borderWidth)
      if (borderWidth !== undefined) entry.borderWidth = borderWidth
      const flipH = readOptionalBoolean(layout.flipH)
      if (flipH !== undefined) entry.flipH = flipH
      const flipV = readOptionalBoolean(layout.flipV)
      if (flipV !== undefined) entry.flipV = flipV
      const rotationX = readOptionalNumber(layout.rotationX)
      if (rotationX !== undefined) entry.rotationX = rotationX
      const rotationY = readOptionalNumber(layout.rotationY)
      if (rotationY !== undefined) entry.rotationY = rotationY
      const rotationZ = readOptionalNumber(layout.rotationZ)
      if (rotationZ !== undefined) entry.rotationZ = rotationZ
      layers[id] = entry
    }

    let circularSpectrum: AspectLayoutSnapshot['circularSpectrum']
    if (snap.circularSpectrum && typeof snap.circularSpectrum === 'object') {
      const cs = snap.circularSpectrum as Record<string, unknown>
      circularSpectrum = {
        innerRadius: readNumber(cs.innerRadius, 0.34),
        maxBarLength: readNumber(cs.maxBarLength, 0.12),
      }
    }

    next[key] = {
      layers,
      ...(circularSpectrum ? { circularSpectrum } : {}),
    }
  }

  return next
}
