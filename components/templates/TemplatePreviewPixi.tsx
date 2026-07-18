'use client'

import { useEffect, useMemo, useRef } from 'react'
import { PixiVisualEngine } from '@/engine/pixi/PixiVisualEngine'
import type { AspectRatio, VisualizerSettings } from '@/types/visualizer'
import { useShaderPresets } from '@/lib/hooks/useShaderPresets'
import { useObject3DTemplates } from '@/lib/hooks/useObject3DTemplates'
import { createEmptyReactive } from '@/utils/audioAnalysis'
import { getListingDemoAudio } from '@/utils/listingDemoAudio'
import { normalizeVisualizerSettings } from '@/utils/projectSettings'
import { PREVIEW_FFT_SIZE, PREVIEW_SAMPLE_RATE } from '@/utils/syntheticPreviewAudio'
import { cn } from '@/lib/utils'

interface TemplatePreviewPixiProps {
  settings: VisualizerSettings
  aspectRatio?: AspectRatio
  className?: string
  /** Play the demo track and drive the visualizer (e.g. on card hover). */
  animate?: boolean
}

const EMPTY_AUDIO = createEmptyReactive()
const SILENT_FREQUENCY_DATA = new Uint8Array(PREVIEW_FFT_SIZE / 2)

/** Live Pixi preview of a template's layer stack. */
export function TemplatePreviewPixi({
  settings,
  aspectRatio,
  className,
  animate = false,
}: TemplatePreviewPixiProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<PixiVisualEngine | null>(null)
  const animateRef = useRef(animate)
  const mountTimeRef = useRef(0)
  const { presets: shaderPresets } = useShaderPresets()
  const { templates: object3dTemplates } = useObject3DTemplates()
  const shaderPresetsRef = useRef(shaderPresets)
  const object3dTemplatesRef = useRef(object3dTemplates)
  animateRef.current = animate
  shaderPresetsRef.current = shaderPresets
  object3dTemplatesRef.current = object3dTemplates

  const previewSettings = useMemo(
    () =>
      normalizeVisualizerSettings({
        ...settings,
        aspectRatio: aspectRatio ?? settings.aspectRatio,
      }),
    [aspectRatio, settings],
  )

  const previewSettingsRef = useRef(previewSettings)
  previewSettingsRef.current = previewSettings

  useEffect(() => {
    engineRef.current?.setShaderPresets(shaderPresets)
  }, [shaderPresets])

  useEffect(() => {
    engineRef.current?.setObject3DTemplates(object3dTemplates)
  }, [object3dTemplates])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    let rafId = 0
    let engineReady = false
    mountTimeRef.current = performance.now()

    const mountEngine = () => {
      if (disposed || engineRef.current) return
      const { width, height } = container.getBoundingClientRect()
      if (width < 2 || height < 2) return

      const engine = new PixiVisualEngine({ container, settings: previewSettingsRef.current })
      engineRef.current = engine

      void engine.ready().then(() => {
        if (disposed || engineRef.current !== engine) return
        engine.setShaderPresets(shaderPresetsRef.current)
        engine.setObject3DTemplates(object3dTemplatesRef.current)
        engine.resize()
        engineReady = true
      })
    }

    mountEngine()

    const resizeObserver = new ResizeObserver(() => {
      if (engineRef.current) {
        engineRef.current.resize()
        return
      }
      mountEngine()
    })
    resizeObserver.observe(container)

    const renderLoop = (now: number) => {
      if (disposed) {
        return
      }

      if (!engineRef.current) {
        mountEngine()
      }

      if (engineReady && engineRef.current) {
        const engine = engineRef.current
        const settingsSnapshot = previewSettingsRef.current
        const isAnimating = animateRef.current
        const demoAudio = getListingDemoAudio()
        const elapsed = (now - mountTimeRef.current) / 1000

        if (isAnimating) {
          const sample = demoAudio.sample(settingsSnapshot)
          if (sample) {
            engine.renderFrameAtTime({
              timeSec: sample.audio.time,
              audio: sample.audio,
              frequencyData: sample.frequencyData,
              sampleRate: sample.sampleRate,
              fftSize: sample.fftSize,
            })
          }
        } else {
          engine.renderFrameAtTime({
            timeSec: elapsed,
            audio: { ...EMPTY_AUDIO },
            frequencyData: SILENT_FREQUENCY_DATA,
            sampleRate: PREVIEW_SAMPLE_RATE,
            fftSize: PREVIEW_FFT_SIZE,
          })
        }
      }

      rafId = requestAnimationFrame(renderLoop)
    }

    rafId = requestAnimationFrame(renderLoop)

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      engineReady = false
      resizeObserver.disconnect()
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
