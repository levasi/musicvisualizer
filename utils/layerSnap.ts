export interface LayerSnapViewport {
  width: number
  height: number
}

export interface LayerSnapBounds {
  halfWidth: number
  halfHeight: number
}

export type LayerSnapAxisKind = 'start' | 'end' | 'center'

export interface LayerSnapResult {
  x: number
  y: number
  /** Active horizontal snap target, if any. */
  snapX: LayerSnapAxisKind | null
  /** Active vertical snap target, if any. */
  snapY: LayerSnapAxisKind | null
}

const DEFAULT_THRESHOLD_PX = 10

interface SnapCandidate {
  dist: number
  value: number
  kind: LayerSnapAxisKind
}

function pickBestSnap(
  candidates: SnapCandidate[],
  threshold: number,
): SnapCandidate | null {
  return candidates.filter((c) => c.dist <= threshold).sort((a, b) => a.dist - b.dist)[0] ?? null
}

/**
 * Magnetic snap for layer drag — canvas edges and center axes.
 * Snaps layer edges to viewport bounds and layer center to center lines.
 */
export function snapLayerCenter(
  centerX: number,
  centerY: number,
  viewport: LayerSnapViewport,
  bounds: LayerSnapBounds,
  threshold = DEFAULT_THRESHOLD_PX,
): LayerSnapResult {
  let x = centerX
  let y = centerY
  const { halfWidth: hw, halfHeight: hh } = bounds
  const { width: vw, height: vh } = viewport

  const xSnaps: SnapCandidate[] = [
    { dist: Math.abs(x - hw), value: hw, kind: 'start' },
    { dist: Math.abs(x + hw - vw), value: vw - hw, kind: 'end' },
    { dist: Math.abs(x - vw / 2), value: vw / 2, kind: 'center' },
  ]
  const ySnaps: SnapCandidate[] = [
    { dist: Math.abs(y - hh), value: hh, kind: 'start' },
    { dist: Math.abs(y + hh - vh), value: vh - hh, kind: 'end' },
    { dist: Math.abs(y - vh / 2), value: vh / 2, kind: 'center' },
  ]

  const bestX = pickBestSnap(xSnaps, threshold)
  const bestY = pickBestSnap(ySnaps, threshold)

  if (bestX) x = bestX.value
  if (bestY) y = bestY.value

  return {
    x,
    y,
    snapX: bestX?.kind ?? null,
    snapY: bestY?.kind ?? null,
  }
}
