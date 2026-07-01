'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { cn } from '@/lib/utils'
import { MusicalNotesScene } from '@/components/home/musicalNotesScene'
import type { MusicalNotesBackgroundHandle } from '@/components/home/musicalNotesBackgroundTypes'

interface MusicalNotesBackgroundProps {
  className?: string
  onReady?: (handle: MusicalNotesBackgroundHandle) => void
}

const MusicalNotesBackground = forwardRef<MusicalNotesBackgroundHandle, MusicalNotesBackgroundProps>(
  function MusicalNotesBackground({ className, onReady }, ref) {
    const containerRef = useRef<HTMLDivElement>(null)
    const sceneRef = useRef<MusicalNotesScene | null>(null)
    const pendingSceneRef = useRef<MusicalNotesScene | null>(null)

    useImperativeHandle(ref, () => ({
      setPointer: (x, y) => sceneRef.current?.setPointer(x, y),
      clearPointer: () => sceneRef.current?.clearPointer(),
      triggerBurst: (x, y) => sceneRef.current?.triggerBurst(x, y),
    }))

    const onReadyRef = useRef(onReady)
    onReadyRef.current = onReady

    useEffect(() => {
      const container = containerRef.current
      if (!container) return

      let cancelled = false
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const maxDpr = 2
      const cleanupFns: (() => void)[] = []

      void (async () => {
        const scene = await MusicalNotesScene.create(container, { reducedMotion, maxDpr })
        pendingSceneRef.current = scene
        if (cancelled) {
          scene.destroy()
          pendingSceneRef.current = null
          return
        }
        sceneRef.current = scene
        pendingSceneRef.current = null

        const handle: MusicalNotesBackgroundHandle = {
          setPointer: (x, y) => scene.setPointer(x, y),
          clearPointer: () => scene.clearPointer(),
          triggerBurst: (x, y) => scene.triggerBurst(x, y),
        }
        onReadyRef.current?.(handle)

        const ro = new ResizeObserver((entries) => {
          const entry = entries[0]
          if (!entry || !sceneRef.current) return
          const { width, height } = entry.contentRect
          sceneRef.current.resize(width, height, maxDpr)
        })
        ro.observe(container)
        cleanupFns.push(() => ro.disconnect())

        let pageVisible = !document.hidden
        let inViewport = true

        const syncPlayback = () => {
          if (!sceneRef.current) return
          if (pageVisible && inViewport) {
            sceneRef.current.resume()
          } else {
            sceneRef.current.pause()
          }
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
      })()

      return () => {
        cancelled = true
        for (const cleanup of cleanupFns) cleanup()
        pendingSceneRef.current?.destroy()
        pendingSceneRef.current = null
        sceneRef.current?.destroy()
        sceneRef.current = null
      }
    }, [])

    return (
      <div
        ref={containerRef}
        aria-hidden
        className={cn('absolute inset-0 pointer-events-none', className)}
      />
    )
  },
)

export default MusicalNotesBackground
