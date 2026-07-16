'use client'

import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { cn } from '@/lib/utils'

type ColumnResizeHandleProps = {
  onResize: (deltaX: number) => void
  className?: string
  'aria-label'?: string
}

export function ColumnResizeHandle({
  onResize,
  className,
  'aria-label': ariaLabel = 'Resize columns',
}: ColumnResizeHandleProps) {
  const lastXRef = useRef(0)
  const draggingRef = useRef(false)

  const endDrag = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // already released
    }
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }, [])

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    draggingRef.current = true
    lastXRef.current = event.clientX
    event.currentTarget.setPointerCapture(event.pointerId)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [])

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return
      const deltaX = event.clientX - lastXRef.current
      lastXRef.current = event.clientX
      if (deltaX !== 0) onResize(deltaX)
    },
    [onResize],
  )

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={ariaLabel}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={cn(
        'group relative z-10 w-1 shrink-0 cursor-col-resize touch-none',
        'bg-border hover:bg-primary/50 active:bg-primary/70',
        'before:absolute before:inset-y-0 before:-left-1.5 before:-right-1.5 before:content-[""]',
        className,
      )}
    />
  )
}
