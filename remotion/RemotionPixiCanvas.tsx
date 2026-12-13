'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useCurrentFrame, useDelayRender } from 'remotion'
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

/** Wait until the browser has presented the latest canvas draw (double rAF). */
function waitForCanvasPresentation(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve())
    })
  })
}

export function RemotionPixiCanvas({
  exportId,
  settings,
  width,
  height,
  transparent = false,
}: RemotionPixiCanvasProps) {
  const frame = useCurrentFrame()
  const { delayRender, continueRender, cancelRender } = useDelayRender()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const engineRef = useRef<PixiVisualEngine | null>(null)
  const [engineReady, setEngineReady] = useState(false)

  // Block Remotion synchronously on first render — useEffect is too late (frame already capturable).
  const initHandleRef = useRef<number | null>(null)
  if (initHandleRef.current === null) {
    initHandleRef.current = delayRender('Pixi export engine init')
  }

  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      if (initHandleRef.current != null) {
        continueRender(initHandleRef.current)
        initHandleRef.current = null
      }
      return
    }

    let disposed = false

    void import('~/engine/pixi/PixiVisualEngine')
      .then(async ({ PixiVisualEngine }) => {
        if (disposed || !containerRef.current) {
          if (initHandleRef.current != null) {
            continueRender(initHandleRef.current)
            initHandleRef.current = null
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

        await engine.ready()
        if (disposed) {
          engine.dispose()
          return
        }

        // Hide until the first real paint so Remotion never screenshots a cleared WebGL buffer.
        const canvas = engine.getCanvas()
        if (canvas) canvas.style.visibility = 'hidden'

        engine.resize()
        engineRef.current = engine
        setEngineReady(true)
        // initHandle is released after the first frame paint in the layout effect.
      })
      .catch((err: unknown) => {
        cancelRender(err instanceof Error ? err : new Error(String(err)))
      })

    return () => {
      disposed = true
      if (initHandleRef.current != null) {
        continueRender(initHandleRef.current)
        initHandleRef.current = null
      }
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }, [cancelRender, continueRender, exportId, height, settings, transparent, width])

  useLayoutEffect(() => {
    if (!engineReady) return

    const handle = delayRender(`Pixi paint frame ${frame}`)
    let cancelled = false

    const paint = async () => {
      const engine = engineRef.current
      const baked = getExportBake(exportId)
      const entry = baked?.frames[frame]

      if (!engine || !baked || !entry) {
        if (!cancelled) continueRender(handle)
        return
      }

      engine.setSettings(settings)
      engine.renderFrameAtTime({
        timeSec: entry.reactive.time,
        audio: entry.reactive,
        frequencyData: entry.frequencyData,
        waveformData: entry.waveformData ?? null,
        waveformDataL: entry.waveformDataL ?? entry.waveformData ?? null,
        waveformDataR: entry.waveformDataR ?? entry.waveformDataL ?? entry.waveformData ?? null,
        sampleRate: baked.sampleRate,
        fftSize: baked.fftSize,
        bandPulses: entry.bandPulses ?? null,
      })

      const canvas = engine.getCanvas()
      if (canvas) canvas.style.visibility = 'visible'

      await waitForCanvasPresentation()
      if (cancelled) return

      continueRender(handle)
      if (initHandleRef.current != null) {
        continueRender(initHandleRef.current)
        initHandleRef.current = null
      }
    }

    void paint()

    return () => {
      cancelled = true
      continueRender(handle)
    }
  }, [continueRender, delayRender, engineReady, exportId, frame, settings])

  return (
    <div
      ref={containerRef}
      style={{
        width,
        height,
        overflow: 'hidden',
        position: 'relative',
        // Match composition bg while the WebGL canvas is hidden / initializing.
        backgroundColor: transparent ? 'transparent' : settings.backgroundColor,
      }}
    />
  )
}
