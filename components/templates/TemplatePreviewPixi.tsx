'use client'

import { useEffect, useMemo, useRef } from 'react'
import { PixiVisualEngine } from '@/engine/pixi/PixiVisualEngine'
import type { AspectRatio, VisualizerSettings } from '@/types/visualizer'
import { normalizeVisualizerSettings } from '@/utils/projectSettings'
import { cn } from '@/lib/utils'

interface TemplatePreviewPixiProps {
  settings: VisualizerSettings
  aspectRatio?: AspectRatio
  className?: string
}

const EMPTY_AUDIO = {
  volume: 0,
  bass: 0,
  mids: 0,
  treble: 0,
  kick: 0,
  kickHit: false,
  snare: 0,
  snareHit: false,
  hihat: 0,
  vocals: 0,
  beat: 0,
  energy: 0,
  mood: 0,
  rms: 0,
  beatPulse: 0,
  intensity: 1,
  transient: 0,
  envelopes: { bass: 0, mids: 0, treble: 0, master: 0 },
  time: 0,
  bpmEstimate: 120,
  barPhase: 0,
} as const

/** Live Pixi preview of a template's layer stack (e.g. spinning vinyl). */
export function TemplatePreviewPixi({
  settings,
  aspectRatio,
  className,
}: TemplatePreviewPixiProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<PixiVisualEngine | null>(null)
  const previewSettings = useMemo(
    () =>
      normalizeVisualizerSettings({
        ...settings,
        aspectRatio: aspectRatio ?? settings.aspectRatio,
      }),
    [aspectRatio, settings],
  )

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    let resizeObserver: ResizeObserver | null = null

    const mountEngine = () => {
      if (disposed || engineRef.current) return
      const { width, height } = container.getBoundingClientRect()
      if (width < 2 || height < 2) return

      const engine = new PixiVisualEngine({ container, settings: previewSettings })
      engineRef.current = engine

      void engine.ready().then(() => {
        if (disposed) {
          engine.dispose()
          engineRef.current = null
          return
        }
        engine.setAudio({ ...EMPTY_AUDIO })
        engine.resize()
        engine.start()
      })
    }

    mountEngine()

    resizeObserver = new ResizeObserver(() => {
      if (engineRef.current) {
        engineRef.current.resize()
        return
      }
      mountEngine()
    })
    resizeObserver.observe(container)

    return () => {
      disposed = true
      resizeObserver?.disconnect()
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }, [previewSettings])

  return (
    <div
      ref={containerRef}
      className={cn('absolute inset-0 h-full w-full', className)}
      aria-hidden
    />
  )
}
