'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import { continueRender, delayRender, useCurrentFrame } from 'remotion'
import type { PixiVisualEngine } from '~/engine/pixi/PixiVisualEngine'
import { getExportBake } from '~/engine/export/exportBakeCache'
import type { VisualizerSettings } from '~/types/visualizer'

export interface RemotionPixiCanvasProps {
  exportId: string
  settings: VisualizerSettings
  width: number
  height: number
  transparent?: boolean
}

export function RemotionPixiCanvas({
  exportId,
  settings,
  width,
  height,
  transparent = false,
}: RemotionPixiCanvasProps) {
  const frame = useCurrentFrame()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const engineRef = useRef<PixiVisualEngine | null>(null)
  const readyHandleRef = useRef<number | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    const handle = delayRender('Pixi export engine init')
    readyHandleRef.current = handle

    void import('~/engine/pixi/PixiVisualEngine').then(({ PixiVisualEngine }) => {
      if (disposed || !containerRef.current) {
        if (readyHandleRef.current != null) {
          continueRender(readyHandleRef.current)
          readyHandleRef.current = null
        }
        return
      }

      const engine = new PixiVisualEngine({
        container: containerRef.current,
        settings,
        headless: true,
        transparent,
        fixedSize: { width, height },
        enableLayerSelection: false,
      })

      void engine.ready().then(() => {
        if (disposed) {
          engine.dispose()
          return
        }
        engine.resize()
        engineRef.current = engine
        if (readyHandleRef.current != null) {
          continueRender(readyHandleRef.current)
          readyHandleRef.current = null
        }
      })
    })

    return () => {
      disposed = true
      if (readyHandleRef.current != null) {
        continueRender(readyHandleRef.current)
        readyHandleRef.current = null
      }
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }, [exportId, height, settings, transparent, width])

  useLayoutEffect(() => {
    const engine = engineRef.current
    const baked = getExportBake(exportId)
    if (!engine || !baked) return

    const entry = baked.frames[frame]
    if (!entry) return

    engine.setSettings(settings)
    engine.renderFrameAtTime({
      timeSec: entry.reactive.time,
      audio: entry.reactive,
      frequencyData: entry.frequencyData,
      sampleRate: baked.sampleRate,
      fftSize: baked.fftSize,
    })
  }, [exportId, frame, settings])

  return (
    <div
      ref={containerRef}
      style={{
        width,
        height,
        overflow: 'hidden',
        position: 'relative',
      }}
    />
  )
}
