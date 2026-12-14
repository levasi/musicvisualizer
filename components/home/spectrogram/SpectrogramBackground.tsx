'use client'

import { useEffect, useRef } from 'react'
import { SpectrogramScene } from '@/components/home/spectrogram/spectrogramScene'
import type {
  SpectrogramBackgroundHandle,
  SpectrogramParams,
} from '@/components/home/spectrogram/spectrogramBackgroundTypes'

interface SpectrogramBackgroundProps {
  className?: string
  params?: Partial<SpectrogramParams>
  onReady?: (handle: SpectrogramBackgroundHandle) => void
  /** A drag, pan or zoom finished; carries the params it changed. */
  onViewChange?: (change: Partial<SpectrogramParams>) => void
  /** Let the mouse drag, pan and wheel-zoom the field (admin tuning only). */
  interactive?: boolean
}

export default function SpectrogramBackground({
  className,
  params,
  onReady,
  onViewChange,
  interactive = false,
}: SpectrogramBackgroundProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SpectrogramScene | null>(null)
  // Read once at mount; later changes go through setParams below.
  const paramsRef = useRef(params)
  paramsRef.current = params
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onViewChangeRef = useRef(onViewChange)
  onViewChangeRef.current = onViewChange
  const interactiveRef = useRef(interactive)
  interactiveRef.current = interactive

  useEffect(() => {
    sceneRef.current?.setInteractive(interactive)
  }, [interactive])

  useEffect(() => {
    if (params) sceneRef.current?.setParams(params)
  }, [params])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const abort = new AbortController()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const maxDpr = Math.min(1.5, window.devicePixelRatio || 1)
    const cleanupFns: (() => void)[] = []
    let scene: SpectrogramScene | null = null

    void (async () => {
      try {
        const created = await SpectrogramScene.create(
          container,
          {
            reducedMotion,
            maxDpr,
            params: paramsRef.current,
            onViewChange: (change) => onViewChangeRef.current?.(change),
            interactive: interactiveRef.current,
          },
          abort.signal,
        )
        if (abort.signal.aborted) {
          created.destroy()
          return
        }
        scene = created
        sceneRef.current = created
        onReadyRef.current?.({
          setParams: (next) => created.setParams(next),
        })

        const ro = new ResizeObserver((entries) => {
          const entry = entries[0]
          if (!entry) return
          created.resize(entry.contentRect.width, entry.contentRect.height, maxDpr)
        })
        ro.observe(container)
        cleanupFns.push(() => ro.disconnect())

        let pageVisible = !document.hidden
        let inViewport = true

        const syncPlayback = () => {
          if (pageVisible && inViewport) created.resume()
          else created.pause()
        }

        const onVisibility = () => {
          pageVisible = !document.hidden
          syncPlayback()
        }
        document.addEventListener('visibilitychange', onVisibility)
        cleanupFns.push(() => document.removeEventListener('visibilitychange', onVisibility))

        const io = new IntersectionObserver(
          ([entry]) => {
            inViewport = entry?.isIntersecting ?? false
            syncPlayback()
          },
          { rootMargin: '80px' },
        )
        io.observe(container)
        cleanupFns.push(() => io.disconnect())

        syncPlayback()
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        throw error
      }
    })()

    return () => {
      abort.abort()
      for (const cleanup of cleanupFns) cleanup()
      scene?.destroy()
      scene = null
      sceneRef.current = null
    }
  }, [])

  return (
    <div
      ref={containerRef}
      aria-hidden
      className={className}
    />
  )
}
