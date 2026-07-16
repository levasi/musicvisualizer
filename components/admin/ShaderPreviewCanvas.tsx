'use client'

import { useEffect, useRef, useState } from 'react'
import { Application, Sprite, Texture } from 'pixi.js'
import type { ShaderUniformDef } from '@/types/shaderPreset'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { AudioReactiveState } from '@/types/visualizer'
import { ShaderLayerFilter } from '@/engine/pixi/ShaderLayerFilter'
import { createEmptyReactive } from '@/utils/audioAnalysis'
import { DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG } from '@/utils/frequencySpectrum'
import { resolveShaderUniformValues } from '@/utils/shaderUniformModulation'
import { SpectrumBandHitTrackerStore } from '@/utils/spectrumBandHits'

export interface ShaderPreviewAudioFrame {
  audio: AudioReactiveState
  /** Song clock when audio is loaded; otherwise the canvas falls back to wall time. */
  timeSec: number | null
  /** Frequency bins for spectrum-band hit detection (uniform audio drives). */
  spectrum?: {
    data: Uint8Array
    sampleRate: number
    fftSize: number
  } | null
}

export interface ShaderPreviewLayerTransform {
  scale: number
  offsetX: number
  offsetY: number
  rotation: number
  opacity: number
}

interface ShaderPreviewCanvasProps {
  fragmentShader: string
  uniformDefs: ShaderUniformDef[]
  uniformValues: Record<string, number | string>
  uniformModulations?: Record<string, { drive: string; amount: number }[]>
  frequencyBands?: SpectrumFrequencyBand[]
  spectrumBandHalfWidthLog?: number
  layerTransform?: ShaderPreviewLayerTransform
  onCompileError: (error: string | null) => void
  /** Sample real audio each frame (from the studio player). */
  getAudioFrame?: () => ShaderPreviewAudioFrame
  className?: string
}

const PREVIEW_WIDTH = 480
const PREVIEW_HEIGHT = 270
const EMPTY_AUDIO = createEmptyReactive()
const DEFAULT_TRANSFORM: ShaderPreviewLayerTransform = {
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  opacity: 1,
}

/** Standalone WebGL preview — compiles `fragmentShader` as a `ShaderLayerFilter` on a full-frame quad. */
export function ShaderPreviewCanvas({
  fragmentShader,
  uniformDefs,
  uniformValues,
  uniformModulations,
  frequencyBands = [],
  spectrumBandHalfWidthLog = DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG,
  layerTransform,
  onCompileError,
  getAudioFrame,
  className,
}: ShaderPreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const appRef = useRef<Application | null>(null)
  const spriteRef = useRef<Sprite | null>(null)
  const filterRef = useRef<ShaderLayerFilter | null>(null)
  const elapsedRef = useRef(0)
  const rafRef = useRef(0)
  const bandHitStoreRef = useRef(new SpectrumBandHitTrackerStore())
  const getAudioFrameRef = useRef(getAudioFrame)
  getAudioFrameRef.current = getAudioFrame
  const uniformDefsRef = useRef(uniformDefs)
  uniformDefsRef.current = uniformDefs
  const uniformValuesRef = useRef(uniformValues)
  uniformValuesRef.current = uniformValues
  const uniformModulationsRef = useRef(uniformModulations)
  uniformModulationsRef.current = uniformModulations
  const frequencyBandsRef = useRef(frequencyBands)
  frequencyBandsRef.current = frequencyBands
  const spectrumBandHalfWidthLogRef = useRef(spectrumBandHalfWidthLog)
  spectrumBandHalfWidthLogRef.current = spectrumBandHalfWidthLog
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
        sprite.anchor.set(0.5)
        sprite.width = PREVIEW_WIDTH
        sprite.height = PREVIEW_HEIGHT
        sprite.position.set(PREVIEW_WIDTH / 2, PREVIEW_HEIGHT / 2)
        app.stage.addChild(sprite)
        spriteRef.current = sprite
        appRef.current = app
        app.canvas.style.width = '100%'
        app.canvas.style.height = 'auto'
        containerRef.current?.appendChild(app.canvas)
        setReady(true)

        let lastNow = 0
        const loop = (now: number) => {
          const dt = lastNow > 0 ? Math.min(0.05, (now - lastNow) / 1000) : 1 / 60
          lastNow = now
          elapsedRef.current += dt
          const filter = filterRef.current
          if (filter) {
            const frame = getAudioFrameRef.current?.()
            const audio = frame?.audio ?? EMPTY_AUDIO
            filter.time = frame?.timeSec ?? elapsedRef.current
            filter.setAudio(audio, 1)

            const bands = frequencyBandsRef.current
            const spectrum = frame?.spectrum ?? null
            bandHitStoreRef.current.update(
              bands,
              spectrum,
              now,
              spectrumBandHalfWidthLogRef.current,
            )
            const resolved = resolveShaderUniformValues(
              {
                uniformValues: uniformValuesRef.current,
                uniformModulations: uniformModulationsRef.current,
              },
              { data: { fragmentShader: '', uniformDefs: uniformDefsRef.current } },
              audio,
              1,
              bands,
              bandHitStoreRef.current,
            )
            for (const def of uniformDefsRef.current) {
              filter.setUniformValue(def.name, resolved[def.name] ?? def.defaultValue)
            }
          }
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
    const sprite = spriteRef.current
    const filter = filterRef.current
    if (!sprite) return
    const transform = layerTransform ?? DEFAULT_TRANSFORM
    const width = Math.max(1, PREVIEW_WIDTH * Math.max(0.01, transform.scale))
    const height = Math.max(1, PREVIEW_HEIGHT * Math.max(0.01, transform.scale))
    sprite.width = width
    sprite.height = height
    sprite.position.set(PREVIEW_WIDTH / 2, PREVIEW_HEIGHT / 2)
    sprite.rotation = -(transform.rotation * Math.PI) / 180
    sprite.alpha = transform.opacity
    filter?.setLayerOffset(transform.offsetX, transform.offsetY)
  }, [layerTransform])

  return <div ref={containerRef} className={className} />
}
