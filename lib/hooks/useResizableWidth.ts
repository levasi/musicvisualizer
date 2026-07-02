'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

interface UseResizableWidthOptions {
  storageKey: string
  defaultWidth: number
  minWidth: number
  maxWidth: number
  /** When true, dragging left increases width (for right-anchored panels). */
  invertDrag?: boolean
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function readStoredWidth(key: string, fallback: number, min: number, max: number) {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback
  } catch {
    return fallback
  }
}

export function useResizableWidth({
  storageKey,
  defaultWidth,
  minWidth,
  maxWidth,
  invertDrag = false,
}: UseResizableWidthOptions) {
  const [width, setWidth] = useState(defaultWidth)
  const widthRef = useRef(defaultWidth)

  useEffect(() => {
    const stored = readStoredWidth(storageKey, defaultWidth, minWidth, maxWidth)
    widthRef.current = stored
    setWidth(stored)
  }, [storageKey, defaultWidth, minWidth, maxWidth])

  const onResizePointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return
      event.preventDefault()

      const startX = event.clientX
      const startWidth = widthRef.current
      const target = event.currentTarget

      try {
        target.setPointerCapture(event.pointerId)
      } catch {
        // Pointer may already be inactive.
      }

      const onMove = (moveEvent: PointerEvent) => {
        if (moveEvent.pointerId !== event.pointerId) return
        const delta = moveEvent.clientX - startX
        const next = clamp(
          invertDrag ? startWidth - delta : startWidth + delta,
          minWidth,
          maxWidth,
        )
        widthRef.current = next
        setWidth(next)
      }

      const onUp = (upEvent: PointerEvent) => {
        if (upEvent.pointerId !== event.pointerId) return
        target.releasePointerCapture(event.pointerId)
        target.removeEventListener('pointermove', onMove)
        target.removeEventListener('pointerup', onUp)
        target.removeEventListener('pointercancel', onUp)
        try {
          window.localStorage.setItem(storageKey, String(widthRef.current))
        } catch {
          // Ignore storage failures.
        }
      }

      target.addEventListener('pointermove', onMove)
      target.addEventListener('pointerup', onUp)
      target.addEventListener('pointercancel', onUp)
    },
    [storageKey, minWidth, maxWidth, invertDrag],
  )

  return { width, onResizePointerDown }
}
