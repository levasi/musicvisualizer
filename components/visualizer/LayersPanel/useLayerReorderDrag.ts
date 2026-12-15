'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { VisualizerLayer } from '@/types/layers'
import { moveLayerToIndex } from '@/layers/shared/layers'

// The header thumbnail is both a click target (expand / shift-select, handled by the header)
// and the drag handle: a press only becomes a reorder drag once it travels this far.
const REORDER_DRAG_THRESHOLD_PX = 4

/**
 * Drag-to-reorder for the layer list. Row geometry is snapshotted at drag start; the dragged
 * row is moved imperatively so pointermove only re-renders when the landing slot changes.
 */
export function useLayerReorderDrag({
  layers,
  setLayers,
  scrollContainerRef,
}: {
  layers: VisualizerLayer[]
  setLayers: (next: VisualizerLayer[]) => void
  scrollContainerRef: RefObject<HTMLDivElement | null>
}) {
  const [reorderDrag, setReorderDrag] = useState<{
    id: string
    fromIndex: number
    rows: { top: number; height: number }[]
    /** Pointer Y at drag start, in scroll-content coordinates. */
    startY: number
    /** Layer ids in list order at drag start; the drag is void if this changes. */
    orderKey: string
  } | null>(null)
  /** Index the dragged layer would land at if dropped now. */
  const [reorderTargetIndex, setReorderTargetIndex] = useState<number | null>(null)
  // The pointer position lives in refs and the dragged row is moved imperatively, so a
  // pointermove only re-renders the panel when the landing slot actually changes.
  const reorderDragRef = useRef<typeof reorderDrag>(null)
  const reorderTargetIndexRef = useRef<number | null>(null)
  const reorderDraggedRowRef = useRef<HTMLElement | null>(null)
  const reorderClientYRef = useRef<number | null>(null)
  /** Pointer pressed on a thumbnail that has not yet moved far enough to start a drag. */
  const reorderPressRef = useRef<{
    layerId: string
    fromIndex: number
    x: number
    y: number
  } | null>(null)
  const reorderSuppressClickRef = useRef(false)
  const cancelReorderDrag = useCallback(() => {
    // React never styles the dragged row (see reorderOffsetFor), so reset it by hand.
    if (reorderDraggedRowRef.current) reorderDraggedRowRef.current.style.transform = ''
    reorderDraggedRowRef.current = null
    reorderDragRef.current = null
    reorderTargetIndexRef.current = null
    reorderClientYRef.current = null
    setReorderDrag(null)
    setReorderTargetIndex(null)
  }, [])

  /** Move the dragged row to the pointer and update the landing slot if it changed. */
  const updateReorderPointer = useCallback((pointerY: number) => {
    const drag = reorderDragRef.current
    if (!drag) return
    const { fromIndex, rows, startY } = drag
    const dragged = rows[fromIndex]
    if (!dragged) return
    const delta = pointerY - startY
    if (reorderDraggedRowRef.current) {
      reorderDraggedRowRef.current.style.transform = `translateY(${delta}px)`
    }
    const center = dragged.top + dragged.height / 2 + delta
    let target = 0
    rows.forEach((row, i) => {
      if (i !== fromIndex && row.top + row.height / 2 < center) target++
    })
    if (target !== reorderTargetIndexRef.current) {
      reorderTargetIndexRef.current = target
      setReorderTargetIndex(target)
    }
  }, [])

  // Undo, toolbar actions or remote edits can add, remove or reorder layers mid-drag; the
  // snapshot (indices and row geometry) would then be wrong, so drop the drag instead.
  // Compared by id order, so ordinary setting edits don't cancel it.
  const layerOrderKey = layers.map((layer) => layer.id).join('\n')
  useEffect(() => {
    const drag = reorderDragRef.current
    if (drag && drag.orderKey !== layerOrderKey) cancelReorderDrag()
  }, [layerOrderKey, cancelReorderDrag])

  /** Start a reorder drag of `layerId`, measured from where the press began. */
  const startReorderDrag = useCallback(
    (handle: HTMLElement, layerId: string, fromIndex: number, pressClientY: number) => {
      const container = scrollContainerRef.current
      if (!container) return false

      // Snapshot row geometry (scroll-content coordinates) before anything moves, so the
      // landing slot is computed against the original layout, not the live preview.
      const containerTop = container.getBoundingClientRect().top - container.scrollTop
      const rowElements = Array.from(
        container.querySelectorAll<HTMLElement>(':scope > [data-layer-id]'),
      )
      const rows = rowElements.map((row) => {
        const rect = row.getBoundingClientRect()
        return { top: rect.top - containerTop, height: rect.height }
      })
      const orderKey = rowElements.map((row) => row.dataset.layerId ?? '').join('\n')
      const startY = pressClientY - containerTop
      const drag = { id: layerId, fromIndex, rows, startY, orderKey }
      reorderDragRef.current = drag
      reorderTargetIndexRef.current = fromIndex
      reorderDraggedRowRef.current = handle.closest<HTMLElement>('[data-layer-id]')
      reorderClientYRef.current = pressClientY
      setReorderDrag(drag)
      setReorderTargetIndex(fromIndex)
      return true
    },
    [],
  )

  const handleReorderPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>, layerId: string, fromIndex: number) => {
      if (e.button !== 0) return
      // No preventDefault: the click that follows a still press must reach the header.
      e.currentTarget.setPointerCapture(e.pointerId)
      reorderPressRef.current = { layerId, fromIndex, x: e.clientX, y: e.clientY }
      reorderSuppressClickRef.current = false
    },
    [],
  )

  const handleReorderPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!reorderDragRef.current) {
        const press = reorderPressRef.current
        if (!press) return
        const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y)
        if (moved < REORDER_DRAG_THRESHOLD_PX) return
        if (!startReorderDrag(e.currentTarget, press.layerId, press.fromIndex, press.y)) return
      }
      const container = scrollContainerRef.current
      if (!container) return
      reorderClientYRef.current = e.clientY
      updateReorderPointer(
        e.clientY - container.getBoundingClientRect().top + container.scrollTop,
      )
    },
    [startReorderDrag, updateReorderPointer],
  )

  const handleReorderPointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      reorderPressRef.current = null
      const drag = reorderDragRef.current
      if (!drag) return
      // A drag ended here: swallow the click the browser fires next.
      reorderSuppressClickRef.current = true
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
      const target = reorderTargetIndexRef.current
      // Clear the drag first so the list change below doesn't trip the mid-drag guard.
      cancelReorderDrag()
      if (target !== null && target !== drag.fromIndex) {
        setLayers(moveLayerToIndex(layers, drag.id, target))
      }
    },
    [cancelReorderDrag, layers, setLayers],
  )

  // While reordering: Escape cancels, and the list auto-scrolls when the cursor nears an edge.
  const isReordering = reorderDrag !== null
  useEffect(() => {
    if (!isReordering) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelReorderDrag()
    }
    window.addEventListener('keydown', onKeyDown)

    let frame = 0
    const EDGE = 48
    const MAX_SPEED = 14
    const tick = () => {
      const container = scrollContainerRef.current
      const clientY = reorderClientYRef.current
      if (container && clientY !== null) {
        const rect = container.getBoundingClientRect()
        let speed = 0
        if (clientY < rect.top + EDGE) speed = -MAX_SPEED * Math.min(1, (rect.top + EDGE - clientY) / EDGE)
        else if (clientY > rect.bottom - EDGE)
          speed = MAX_SPEED * Math.min(1, (clientY - (rect.bottom - EDGE)) / EDGE)
        if (speed !== 0) {
          const before = container.scrollTop
          container.scrollTop += speed
          if (container.scrollTop !== before) {
            updateReorderPointer(clientY - rect.top + container.scrollTop)
          }
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      cancelAnimationFrame(frame)
    }
  }, [cancelReorderDrag, isReordering, updateReorderPointer])

  /**
   * Vertical preview offset for a row while a reorder drag is in progress. `null` for the
   * dragged row itself: updateReorderPointer moves it directly, and React must not touch it.
   */
  const reorderOffsetFor = (index: number): number | null => {
    if (!reorderDrag || reorderTargetIndex === null) return 0
    const { fromIndex, rows } = reorderDrag
    if (index === fromIndex) return null
    const height = rows[fromIndex]?.height ?? 0
    const to = reorderTargetIndex
    if (to > fromIndex && index > fromIndex && index <= to) return -height
    if (to < fromIndex && index >= to && index < fromIndex) return height
    return 0
  }

  /** Where the dropped row will sit: shown as a placeholder in the gap the other rows open. */
  const reorderPlaceholder = (() => {
    if (!reorderDrag || reorderTargetIndex === null) return null
    const { fromIndex, rows } = reorderDrag
    const others = rows.filter((_, i) => i !== fromIndex)
    let top = rows[0]?.top ?? 0
    for (let i = 0; i < reorderTargetIndex; i++) top += others[i]?.height ?? 0
    return { top, height: rows[fromIndex]?.height ?? 0 }
  })()

  return {
    reorderDrag,
    reorderDragRef,
    reorderPressRef,
    reorderSuppressClickRef,
    cancelReorderDrag,
    handleReorderPointerDown,
    handleReorderPointerMove,
    handleReorderPointerUp,
    reorderOffsetFor,
    reorderPlaceholder,
  }
}
