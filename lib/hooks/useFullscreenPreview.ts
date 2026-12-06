'use client'

import { useCallback, useEffect, useState, type RefObject } from 'react'

type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
  mozFullScreenEnabled?: boolean
  mozFullScreenElement?: Element | null
  mozCancelFullScreen?: () => Promise<void> | void
  msFullscreenEnabled?: boolean
  msFullscreenElement?: Element | null
  msExitFullscreen?: () => Promise<void> | void
}

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
  mozRequestFullScreen?: () => Promise<void> | void
  msRequestFullscreen?: () => Promise<void> | void
}

function getFullscreenElement(): Element | null {
  const doc = document as FullscreenDocument
  return (
    doc.fullscreenElement ??
    doc.webkitFullscreenElement ??
    doc.mozFullScreenElement ??
    doc.msFullscreenElement ??
    null
  )
}

function isFullscreenApiSupported(): boolean {
  const doc = document as FullscreenDocument
  if (doc.fullscreenEnabled === false) return false
  if (doc.webkitFullscreenEnabled === false) return false
  if (typeof document.createElement('div').requestFullscreen === 'function') return true
  const probe = document.createElement('div') as FullscreenElement
  return (
    typeof probe.webkitRequestFullscreen === 'function' ||
    typeof probe.mozRequestFullScreen === 'function' ||
    typeof probe.msRequestFullscreen === 'function'
  )
}

async function requestElementFullscreen(el: HTMLElement): Promise<void> {
  const target = el as FullscreenElement
  if (typeof target.requestFullscreen === 'function') {
    await target.requestFullscreen()
    return
  }
  if (typeof target.webkitRequestFullscreen === 'function') {
    await target.webkitRequestFullscreen()
    return
  }
  if (typeof target.mozRequestFullScreen === 'function') {
    await target.mozRequestFullScreen()
    return
  }
  if (typeof target.msRequestFullscreen === 'function') {
    await target.msRequestFullscreen()
  }
}

async function exitDocumentFullscreen(): Promise<void> {
  const doc = document as FullscreenDocument
  if (typeof doc.exitFullscreen === 'function') {
    await doc.exitFullscreen()
    return
  }
  if (typeof doc.webkitExitFullscreen === 'function') {
    await doc.webkitExitFullscreen()
    return
  }
  if (typeof doc.mozCancelFullScreen === 'function') {
    await doc.mozCancelFullScreen()
    return
  }
  if (typeof doc.msExitFullscreen === 'function') {
    await doc.msExitFullscreen()
  }
}

/**
 * Fullscreen API wrapper for the visualizer preview container.
 * Uses vendor-prefixed fallbacks — iOS Safari often lacks unprefixed exitFullscreen.
 */
export function useFullscreenPreview(containerRef: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isSupported, setIsSupported] = useState(false)

  const syncState = useCallback(() => {
    setIsFullscreen(getFullscreenElement() === containerRef.current)
  }, [containerRef])

  const enter = useCallback(async () => {
    const el = containerRef.current
    if (!el || !isSupported) return
    if (getFullscreenElement()) return
    await requestElementFullscreen(el)
  }, [containerRef, isSupported])

  const exit = useCallback(async () => {
    if (!getFullscreenElement()) return
    await exitDocumentFullscreen()
  }, [])

  const toggle = useCallback(async () => {
    if (isFullscreen) await exit()
    else await enter()
  }, [enter, exit, isFullscreen])

  useEffect(() => {
    setIsSupported(isFullscreenApiSupported())
    const onChange = () => syncState()
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    syncState()
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
      if (getFullscreenElement() === containerRef.current) {
        void exitDocumentFullscreen().catch(() => {})
      }
    }
  }, [containerRef, syncState])

  return { isFullscreen, isSupported, enter, exit, toggle }
}
