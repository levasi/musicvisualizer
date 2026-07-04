import type { TextLikeLayer, VisualizerLayer } from '@/types/layers'
import type { VisualizerSettings } from '@/types/visualizer'

const STORAGE_KEY = 'mv-debug-positions'
const DISABLE_KEY = 'mv-debug-positions-off'

let announced = false

function readQueryFlag(): boolean | null {
  if (typeof window === 'undefined') return null
  const value = new URLSearchParams(window.location.search).get('debug-positions')
  if (value === '1' || value === 'true') return true
  if (value === '0' || value === 'false') return false
  return null
}

export function isLayerPositionDebugEnabled(): boolean {
  if (typeof window === 'undefined') return false

  try {
    if (window.localStorage.getItem(DISABLE_KEY) === '1') return false
    if (window.localStorage.getItem(STORAGE_KEY) === '1') return true
  } catch {
    /* ignore storage errors */
  }

  const queryFlag = readQueryFlag()
  if (queryFlag !== null) return queryFlag

  return process.env.NODE_ENV === 'development'
}

export function enableLayerPositionDebug() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(DISABLE_KEY)
  window.localStorage.setItem(STORAGE_KEY, '1')
  announced = false
  announceDebugEnabled()
}

export function disableLayerPositionDebug() {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(DISABLE_KEY, '1')
  window.localStorage.removeItem(STORAGE_KEY)
  announced = false
  console.log('[mv-positions] Debug disabled.')
}

function announceDebugEnabled() {
  if (announced || !isLayerPositionDebugEnabled()) return
  announced = true
  console.log(
    '[mv-positions] Debug ON — drag text, save, reload. Disable: mvDisablePositionDebug()',
  )
}

function textLikeLayers(layers: VisualizerLayer[] | undefined) {
  return (layers ?? [])
    .filter((layer) => layer.type === 'text' || layer.type === 'timer')
    .map((layer) => {
      const styled = layer as TextLikeLayer
      return {
        id: layer.id,
        name: layer.name,
        type: layer.type,
        offsetX: styled.offsetX,
        offsetY: styled.offsetY,
        scale: styled.scale,
      }
    })
}

function formatLayerPositionSummary(layers: VisualizerLayer[] | undefined): string {
  const rows = textLikeLayers(layers)
  if (rows.length === 0) return '(no text/timer layers)'
  return rows
    .map((row) => `${row.id} x=${row.offsetX.toFixed(3)} y=${row.offsetY.toFixed(3)}`)
    .join(' | ')
}

export function logLayerPositions(
  label: string,
  settings: VisualizerSettings,
  extra?: Record<string, unknown>,
) {
  if (!isLayerPositionDebugEnabled()) return
  announceDebugEnabled()

  const summary = formatLayerPositionSummary(settings.layers)
  console.log(`[mv-positions] ${label} :: ${summary}`, {
    layerCount: settings.layers?.length ?? 0,
    ...extra,
  })
}

export function logLayerTransform(
  label: string,
  payload: Record<string, unknown>,
) {
  if (!isLayerPositionDebugEnabled()) return
  announceDebugEnabled()
  const patch = payload.patch as { offsetX?: number; offsetY?: number; scale?: number } | undefined
  const patchSummary = patch
    ? `x=${patch.offsetX?.toFixed(3) ?? '—'} y=${patch.offsetY?.toFixed(3) ?? '—'} scale=${patch.scale?.toFixed(3) ?? '—'}`
    : ''
  console.log(`[mv-positions] ${label} :: ${patchSummary}`, payload)
}
