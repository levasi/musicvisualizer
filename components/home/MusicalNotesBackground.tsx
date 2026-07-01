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
    const mountGenRef = useRef(0)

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

      const mountGen = ++mountGenRef.current
      const abort = new AbortController()
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const maxDpr = 2
      const cleanupFns: (() => void)[] = []

      const destroyScene = (scene: MusicalNotesScene | null) => {
        if (!scene) return
        scene.pause()
        scene.destroy()
      }

      void (async () => {
        try {
          const scene = await MusicalNotesScene.create(
            container,
            { reducedMotion, maxDpr },
            abort.signal,
          )

          if (abort.signal.aborted || mountGen !== mountGenRef.current) {
            destroyScene(scene)
            return
          }

          sceneRef.current = scene

          const handle: MusicalNotesBackgroundHandle = {
            setPointer: (x, y) => scene.setPointer(x, y),
            clearPointer: () => scene.clearPointer(),
            triggerBurst: (x, y) => scene.triggerBurst(x, y),
          }
          onReadyRef.current?.(handle)

          const ro = new ResizeObserver((entries) => {
            const entry = entries[0]
            if (!entry || sceneRef.current !== scene) return
            const { width, height } = entry.contentRect
            scene.resize(width, height, maxDpr)
          })
          ro.observe(container)
          cleanupFns.push(() => ro.disconnect())

          let pageVisible = !document.hidden
          let inViewport = true

          const syncPlayback = () => {
            if (sceneRef.current !== scene) return
            if (pageVisible && inViewport) {
              scene.resume()
            } else {
              scene.pause()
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

          syncPlayback()
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
          throw error
        }
      })()

      return () => {
        abort.abort()
        mountGenRef.current += 1
        for (const cleanup of cleanupFns) cleanup()
        destroyScene(sceneRef.current)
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
