'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { aspectRatioToSize } from '@/utils/frequencyBands'
import type { AspectRatio } from '@/types/visualizer'

type AspectRatioSource = AspectRatio | (() => AspectRatio)

function resolveAspectRatio(source: AspectRatioSource): AspectRatio {
  return typeof source === 'function' ? source() : source
}

/** Size preview canvas to fit container while preserving output aspect ratio */
export function usePreviewViewport(aspectRatio: AspectRatioSource) {
  const outerRef = useRef<HTMLDivElement | null>(null)
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 })
  const [aspect, setAspect] = useState<AspectRatio>(() => resolveAspectRatio(aspectRatio))

  const updateSize = useCallback(() => {
    const el = outerRef.current
    if (!el) return
    const maxWidth = el.clientWidth
    const maxHeight = el.clientHeight
    setBoxSize(aspectRatioToSize(aspect, maxWidth, maxHeight))
  }, [aspect])

  useEffect(() => {
    setAspect(resolveAspectRatio(aspectRatio))
  }, [aspectRatio])

  useEffect(() => {
    updateSize()
    const el = outerRef.current
    if (!el) return
    const resizeObserver = new ResizeObserver(updateSize)
    resizeObserver.observe(el)
    return () => resizeObserver.disconnect()
  }, [updateSize])

  const boxStyle = useMemo(
    () => ({
      width: boxSize.width > 0 ? `${boxSize.width}px` : '100%',
      height: boxSize.height > 0 ? `${boxSize.height}px` : '100%',
      maxWidth: '100%',
      maxHeight: '100%',
    }),
    [boxSize.height, boxSize.width],
  )

  const isReady = boxSize.width > 0 && boxSize.height > 0

  return { outerRef, boxSize, boxStyle, isReady, updateSize }
}
