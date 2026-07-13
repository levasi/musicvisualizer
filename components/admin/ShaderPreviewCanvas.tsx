'use client'

import { useEffect, useRef, useState } from 'react'
import { Application, Sprite, Texture } from 'pixi.js'
import type { ShaderUniformDef } from '@/types/shaderPreset'
import { ShaderLayerFilter } from '@/engine/pixi/ShaderLayerFilter'

interface ShaderPreviewCanvasProps {
  fragmentShader: string
  uniformDefs: ShaderUniformDef[]
  uniformValues: Record<string, number | string>
  onCompileError: (error: string | null) => void
  className?: string
}

const PREVIEW_WIDTH = 480
const PREVIEW_HEIGHT = 270

/** Standalone WebGL preview — compiles `fragmentShader` as a `ShaderLayerFilter` on a full-frame quad. */
export function ShaderPreviewCanvas({
  fragmentShader,
  uniformDefs,
  uniformValues,
  onCompileError,
  className,
}: ShaderPreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const appRef = useRef<Application | null>(null)
  const spriteRef = useRef<Sprite | null>(null)
  const filterRef = useRef<ShaderLayerFilter | null>(null)
  const elapsedRef = useRef(0)
  const rafRef = useRef(0)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!containerRef.current) return
    let disposed = false
    const app = new Application()

    void app
      .init({
        width: PREVIEW_WIDTH,
        height: PREVIEW_HEIGHT,
        antialias: true,
        autoStart: false,
        preference: 'webgl',
        background: '#000000',
      })
      .then(() => {
        if (disposed) {
          try {
            app.destroy(true, { children: true })
          } catch {
            /* teardown race */
          }
          return
        }
        const sprite = new Sprite(Texture.WHITE)
        sprite.width = PREVIEW_WIDTH
        sprite.height = PREVIEW_HEIGHT
        app.stage.addChild(sprite)
        spriteRef.current = sprite
        appRef.current = app
        app.canvas.style.width = '100%'
        app.canvas.style.height = 'auto'
        containerRef.current?.appendChild(app.canvas)
        setReady(true)

        const loop = () => {
          elapsedRef.current += 1 / 60
          if (filterRef.current) filterRef.current.time = elapsedRef.current
          app.render()
          rafRef.current = requestAnimationFrame(loop)
        }
        rafRef.current = requestAnimationFrame(loop)
      })

    return () => {
      disposed = true
      cancelAnimationFrame(rafRef.current)
      if (filterRef.current) {
        try {
          filterRef.current.destroy()
        } catch {
          /* teardown race */
        }
        filterRef.current = null
      }
      try {
        appRef.current?.destroy(true, { children: true })
      } catch {
        /* teardown race */
      }
      appRef.current = null
      spriteRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!ready || !spriteRef.current) return

    if (filterRef.current) {
      spriteRef.current.filters = []
      try {
        filterRef.current.destroy()
      } catch {
        /* teardown race */
      }
      filterRef.current = null
    }

    try {
      const filter = new ShaderLayerFilter(fragmentShader, uniformDefs)
      spriteRef.current.filters = [filter]
      filterRef.current = filter
      onCompileError(null)
    } catch (err) {
      onCompileError(err instanceof Error ? err.message : 'Shader failed to compile')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fragmentShader, uniformDefs])

  useEffect(() => {
    if (!filterRef.current) return
    for (const def of uniformDefs) {
      filterRef.current.setUniformValue(def.name, uniformValues[def.name] ?? def.defaultValue)
    }
  }, [uniformDefs, uniformValues])

  return <div ref={containerRef} className={className} />
}
