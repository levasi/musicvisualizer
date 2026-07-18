'use client'

import { useEffect, useRef, useState } from 'react'
import { Application, Container } from 'pixi.js'
import { PixiObject3DRenderer } from '@/engine/pixi/PixiObject3DRenderer'
import type { Object3DLayer } from '@/types/layers'
import type { Object3DTemplate } from '@/types/object3dTemplate'
import type { ShaderPreviewAudioFrame } from '@/components/admin/ShaderPreviewCanvas'
import { cn } from '@/lib/utils'

interface Object3DPreviewCanvasProps {
  layer: Object3DLayer
  template: Object3DTemplate
  getAudioFrame: () => ShaderPreviewAudioFrame
  className?: string
}

/** Live Three.js→Pixi preview for admin 3D Studio drafts. */
export function Object3DPreviewCanvas({
  layer,
  template,
  getAudioFrame,
  className,
}: Object3DPreviewCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef(layer)
  const templateRef = useRef(template)
  const getAudioFrameRef = useRef(getAudioFrame)
  const [codeError, setCodeError] = useState<string | null>(null)
  layerRef.current = layer
  templateRef.current = template
  getAudioFrameRef.current = getAudioFrame

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    let disposed = false
    let raf = 0
    let app: Application | null = null
    let renderer: PixiObject3DRenderer | null = null
    const start = performance.now()

    void (async () => {
      const nextApp = new Application()
      await nextApp.init({
        resizeTo: host,
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(2, window.devicePixelRatio || 1),
      })
      if (disposed) {
        nextApp.destroy(true)
        return
      }
      app = nextApp
      host.appendChild(nextApp.canvas)
      nextApp.canvas.style.width = '100%'
      nextApp.canvas.style.height = '100%'
      nextApp.canvas.style.display = 'block'

      const root = new Container()
      root.sortableChildren = true
      nextApp.stage.addChild(root)
      renderer = new PixiObject3DRenderer(root)

      const tick = () => {
        if (disposed || !app || !renderer) return
        const frame = getAudioFrameRef.current()
        const size = {
          width: Math.max(1, app.screen.width),
          height: Math.max(1, app.screen.height),
        }
        const current = layerRef.current
        const tmpl = templateRef.current
        const emissive =
          typeof current.optionValues.emissiveIntensity === 'number'
            ? current.optionValues.emissiveIntensity
            : 0
        renderer.updateConfig(
          current,
          tmpl,
          size,
          {
            offsetX: current.offsetX,
            offsetY: current.offsetY,
            scale: current.scale,
            rotationZDeg: current.rotationZ,
            rotationXDeg: current.rotationX,
            rotationYDeg: current.rotationY,
            extrudeDepthMul: 1,
            emissiveIntensity: emissive,
            opacity: current.opacity,
            zIndex: 1,
          },
          {
            time: (performance.now() - start) / 1000,
            audio: {
              bass: frame.audio.bass,
              mids: frame.audio.mids,
              treble: frame.audio.treble,
              volume: frame.audio.volume,
              kick: frame.audio.kick,
              beat: frame.audio.beat,
              energy: frame.audio.energy,
            },
          },
        )
        const nextError =
          tmpl.data.source === 'code' ? renderer.getLastCodeError() : null
        setCodeError((prev) => (prev === nextError ? prev : nextError))
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      renderer?.dispose()
      if (app) {
        try {
          host.contains(app.canvas) && host.removeChild(app.canvas)
          app.destroy(true)
        } catch {
          /* already torn down */
        }
      }
    }
  }, [])

  return (
    <div ref={hostRef} className={cn('relative min-h-[240px]', className)}>
      {codeError ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 max-h-[40%] overflow-y-auto bg-black/80 p-2 text-[11px] leading-snug text-red-300">
          {codeError}
        </div>
      ) : null}
    </div>
  )
}
