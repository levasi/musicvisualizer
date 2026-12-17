'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useCurrentFrame, useDelayRender, useVideoConfig } from 'remotion'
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
  const { fps } = useVideoConfig()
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
    const engine = engineRef.current
    const baked = getExportBake(exportId)
    const entry = baked?.frames[frame]
    let released = false
    const release = () => {
      if (released) return
      released = true
      continueRender(handle)
    }

    if (!engine || !baked || !entry) {
      release()
      return release
    }

    const paint = () => {
      // Settings are fixed for the whole export and were applied when the engine started
      // (ready() syncs them, and update() inside renderFrameAtTime re-applies layer visuals).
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
        // Step animations by the export's frame interval, not the preview's 60 fps.
        dt: 1 / fps,
      })

      const canvas = engine.getCanvas()
      // Drop the inline `hidden` rather than forcing `visible`: the web renderer mounts the
      // composition in a fixed, `visibility: hidden` wrapper behind the page, and a `visible`
      // child would show through translucent editor UI. The renderer copies canvases whatever
      // their CSS visibility, so inheriting `hidden` doesn't affect the export.
      if (canvas) canvas.style.removeProperty('visibility')

      // No wait for the browser to present the frame: the canvas keeps its drawing buffer
      // (preserveDrawingBuffer), and the web renderer copies it with drawImage, which reads
      // the buffer app.render() just drew. Waiting on requestAnimationFrame capped the export
      // at the display refresh rate and stalled it in background tabs.
      release()
      if (initHandleRef.current != null) {
        continueRender(initHandleRef.current)
        initHandleRef.current = null
      }
    }

    if (engine.hasVideoLayers()) {
      // Video layers seek to this frame's time first, so they stay in step at any render speed.
      engine
        .seekVideosForFrame(entry.reactive.time)
        .then(() => {
          if (!released) paint()
        })
        .catch((err: unknown) => {
          cancelRender(err instanceof Error ? err : new Error(String(err)))
        })
    } else {
      paint()
    }

    return release
  }, [cancelRender, continueRender, delayRender, engineReady, exportId, fps, frame])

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
