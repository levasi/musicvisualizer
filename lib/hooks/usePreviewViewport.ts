'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { aspectRatioToSize } from '@/utils/frequencyBands'
import { aspectRatioToParts } from '@/utils/aspectRatio'
import type { AspectRatio } from '@/types/visualizer'

type AspectRatioSource = AspectRatio | (() => AspectRatio)

function resolveAspectRatio(source: AspectRatioSource): AspectRatio {
  return typeof source === 'function' ? source() : source
}

/**
 * Letterboxes the preview canvas to fit the viewport while preserving output aspect ratio.
 * Sizes are applied synchronously to avoid fullscreen / large-screen layout races.
 */
export function usePreviewViewport(aspectRatio: AspectRatioSource) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 })
  const [aspect, setAspect] = useState<AspectRatio>(() => resolveAspectRatio(aspectRatio))

  const applyLayout = useCallback(() => {
    const viewport = viewportRef.current
    const box = boxRef.current
    if (!viewport || !box) return { width: 0, height: 0 }

    const viewportStyle = getComputedStyle(viewport)
    const boxStyle = getComputedStyle(box)
    const padX =
      parseFloat(viewportStyle.paddingLeft) + parseFloat(viewportStyle.paddingRight)
    const padY =
      parseFloat(viewportStyle.paddingTop) + parseFloat(viewportStyle.paddingBottom)
    const borderX =
      parseFloat(boxStyle.borderLeftWidth) + parseFloat(boxStyle.borderRightWidth)
    const borderY =
      parseFloat(boxStyle.borderTopWidth) + parseFloat(boxStyle.borderBottomWidth)

    const maxWidth = Math.max(0, viewport.clientWidth - padX - borderX)
    const maxHeight = Math.max(0, viewport.clientHeight - padY - borderY)

    const next = aspectRatioToSize(aspect, maxWidth, maxHeight)

    if (next.width > 0 && next.height > 0) {
      box.style.width = `${next.width}px`
      box.style.height = `${next.height}px`
      // Force layout so Pixi reads final client dimensions in the same turn
      void box.offsetWidth
    }

    setBoxSize((prev) =>
      prev.width === next.width && prev.height === next.height ? prev : next,
    )
    return next
  }, [aspect])

  useEffect(() => {
    setAspect(resolveAspectRatio(aspectRatio))
  }, [aspectRatio])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    applyLayout()
    const resizeObserver = new ResizeObserver(() => applyLayout())
    resizeObserver.observe(viewport)
    return () => resizeObserver.disconnect()
  }, [applyLayout])

  useEffect(() => {
    const onFullscreenChange = () => {
      requestAnimationFrame(() => {
        applyLayout()
        requestAnimationFrame(() => applyLayout())
      })
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    window.addEventListener('resize', onFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      window.removeEventListener('resize', onFullscreenChange)
    }
  }, [applyLayout])

  const parts = useMemo(() => aspectRatioToParts(aspect), [aspect])

  const boxStyle = useMemo(
    () =>
      ({
        '--preview-ar-w': parts.w,
        '--preview-ar-h': parts.h,
      }) as CSSProperties,
    [parts.h, parts.w],
  )

  const isReady = boxSize.width > 0 && boxSize.height > 0

  return {
    viewportRef,
    outerRef: viewportRef,
    boxRef,
    boxStyle,
    boxSize,
    aspect,
    isReady,
    updateSize: applyLayout,
  }
}
