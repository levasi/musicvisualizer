'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { cn } from '@/lib/utils'
import { WavetableScene } from '@/components/home/wavetableScene'
import type {
  WavetableBackgroundHandle,
  WavetableParams,
} from '@/components/home/wavetableBackgroundTypes'

interface WavetableBackgroundProps {
  className?: string
  params?: Partial<WavetableParams>
  onReady?: (handle: WavetableBackgroundHandle) => void
}

const WavetableBackground = forwardRef<WavetableBackgroundHandle, WavetableBackgroundProps>(
  function WavetableBackground({ className, params, onReady }, ref) {
    const containerRef = useRef<HTMLDivElement>(null)
    const sceneRef = useRef<WavetableScene | null>(null)
    const mountGenRef = useRef(0)
    const paramsRef = useRef(params)
    paramsRef.current = params

    useImperativeHandle(ref, () => ({
      setParams: (next) => sceneRef.current?.setParams(next),
      triggerRippleAtClient: (clientX, clientY) =>
        sceneRef.current?.triggerRippleAtClient(clientX, clientY) ?? false,
    }))

    const onReadyRef = useRef(onReady)
    onReadyRef.current = onReady

    useEffect(() => {
      if (params) {
        sceneRef.current?.setParams(params)
      }
    }, [params])

    useEffect(() => {
      const container = containerRef.current
      if (!container) return

      const mountGen = ++mountGenRef.current
      const abort = new AbortController()
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const maxDpr = Math.min(1.25, window.devicePixelRatio || 1)
      const cleanupFns: (() => void)[] = []

      const destroyScene = (scene: WavetableScene | null) => {
        if (!scene) return
        scene.pause()
        scene.destroy()
      }

      void (async () => {
        try {
          const scene = await WavetableScene.create(
            container,
            { reducedMotion, maxDpr, params: paramsRef.current },
            abort.signal,
          )

          if (abort.signal.aborted || mountGen !== mountGenRef.current) {
            destroyScene(scene)
            return
          }

          sceneRef.current = scene

          const handle: WavetableBackgroundHandle = {
            setParams: (next) => scene.setParams(next),
            triggerRippleAtClient: (clientX, clientY) =>
              scene.triggerRippleAtClient(clientX, clientY),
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

export default WavetableBackground
