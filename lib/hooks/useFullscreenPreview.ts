'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Fullscreen API wrapper for the visualizer preview container.
 */
export function useFullscreenPreview(containerRef: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isSupported, setIsSupported] = useState(false)

  const syncState = useCallback(() => {
    setIsFullscreen(document.fullscreenElement === containerRef.current)
  }, [containerRef])

  const enter = useCallback(async () => {
    const el = containerRef.current
    if (!el || !isSupported) return
    if (document.fullscreenElement) return
    await el.requestFullscreen()
  }, [containerRef, isSupported])

  const exit = useCallback(async () => {
    if (!document.fullscreenElement) return
    await document.exitFullscreen()
  }, [])

  const toggle = useCallback(async () => {
    if (isFullscreen) await exit()
    else await enter()
  }, [enter, exit, isFullscreen])

  useEffect(() => {
    setIsSupported(document.fullscreenEnabled !== false)
    document.addEventListener('fullscreenchange', syncState)
    syncState()
    return () => {
      document.removeEventListener('fullscreenchange', syncState)
      if (document.fullscreenElement === containerRef.current) {
        document.exitFullscreen().catch(() => {})
      }
    }
  }, [containerRef, syncState])

  return { isFullscreen, isSupported, enter, exit, toggle }
}
