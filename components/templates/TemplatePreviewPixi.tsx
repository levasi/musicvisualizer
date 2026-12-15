'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { PixiVisualEngine } from '@/engine/pixi/PixiVisualEngine'
import type { BakedAudioExport } from '@/engine/export/exportBakeCache'
import type { AspectRatio, VisualizerSettings } from '@/types/visualizer'
import type { ShaderPreset } from '@/types/shaderPreset'
import type { Object3DTemplate } from '@/types/object3dTemplate'
import { createEmptyReactive } from '@/features/audio/audioAnalysis'
import { normalizeVisualizerSettings } from '@/features/project/projectSettings'
import { bakePreviewLoop, PREVIEW_LOOP_BPM, PREVIEW_LOOP_FPS } from '@/features/audio/previewAudioLoop'
import {
  PREVIEW_FFT_SIZE,
  PREVIEW_SAMPLE_RATE,
  sampleSyntheticBeat,
} from '@/features/audio/syntheticPreviewAudio'
import { cn } from '@/lib/utils'

interface TemplatePreviewPixiProps {
  settings: VisualizerSettings
  aspectRatio?: AspectRatio
  className?: string
  /** Drive the visualizer with the silent preview music loop (e.g. on card hover). */
  animate?: boolean
  /** Fetched once by the parent and shared across all previews. */
  shaderPresets: ShaderPreset[]
  object3dTemplates: Object3DTemplate[]
}

const EMPTY_AUDIO = createEmptyReactive()
const SILENT_FREQUENCY_DATA = new Uint8Array(PREVIEW_FFT_SIZE / 2)

/** Live Pixi preview of a template's layer stack. */
export function TemplatePreviewPixi({
  settings,
  aspectRatio,
  className,
  animate = false,
  shaderPresets,
  object3dTemplates,
}: TemplatePreviewPixiProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<PixiVisualEngine | null>(null)
  const animateRef = useRef(animate)
  const kickRef = useRef<(() => void) | null>(null)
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
        projectBpm: settings.projectBpm || PREVIEW_LOOP_BPM,
      }),
    [aspectRatio, settings],
  )

  const previewSettingsRef = useRef(previewSettings)
  previewSettingsRef.current = previewSettings

  // Load Pixi and mount the renderer only once the card is near the viewport.
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const container = containerRef.current
    if (!container || visible) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setVisible(true)
      },
      { rootMargin: '300px' },
    )
    observer.observe(container)
    return () => observer.disconnect()
  }, [visible])

  useEffect(() => {
    engineRef.current?.setShaderPresets(shaderPresets)
    kickRef.current?.()
  }, [shaderPresets])

  useEffect(() => {
    engineRef.current?.setObject3DTemplates(object3dTemplates)
    kickRef.current?.()
  }, [object3dTemplates])

  useEffect(() => {
    kickRef.current?.()
  }, [animate])

  // Analyze the shared music loop with this template's settings the first time it animates.
  // Until it's ready, the render loop falls back to the synthetic beat.
  const musicLoopRef = useRef<BakedAudioExport | null>(null)
  useEffect(() => {
    musicLoopRef.current = null
  }, [previewSettings])
  useEffect(() => {
    if (!animate) return
    let cancelled = false
    bakePreviewLoop(previewSettings)
      .then((loop) => {
        if (!cancelled) musicLoopRef.current = loop
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [animate, previewSettings])

  useEffect(() => {
    const container = containerRef.current
    if (!container || !visible) return

    let disposed = false
    let mounting = false
    let rafId = 0
    let engineReady = false
    let looping = false
    let hoverStart = -1
    let prevBeatTime = 0

    /** Run the frame loop; it stops itself after one still frame when not hovered. */
    const kick = () => {
      if (disposed || looping) return
      looping = true
      rafId = requestAnimationFrame(renderLoop)
    }
    kickRef.current = kick

    const mountEngine = async () => {
      if (disposed || mounting || engineRef.current) return
      const { width, height } = container.getBoundingClientRect()
      if (width < 2 || height < 2) return

      mounting = true
      const { PixiVisualEngine } = await import('@/engine/pixi/PixiVisualEngine')
      mounting = false
      if (disposed || engineRef.current) return

      const engine = new PixiVisualEngine({ container, settings: previewSettingsRef.current })
      engineRef.current = engine

      void engine.ready().then(() => {
        if (disposed || engineRef.current !== engine) return
        engine.setShaderPresets(shaderPresetsRef.current)
        engine.setObject3DTemplates(object3dTemplatesRef.current)
        engine.resize()
        engineReady = true
        kick()
      })
    }

    void mountEngine()

    const resizeObserver = new ResizeObserver(() => {
      if (engineRef.current) {
        engineRef.current.resize()
        kick()
        return
      }
      void mountEngine()
    })
    resizeObserver.observe(container)

    const renderLoop = (now: number) => {
      if (disposed) {
        return
      }

      if (!engineReady || !engineRef.current) {
        // Not ready yet; ready() calls kick() again.
        looping = false
        return
      }

      {
        const engine = engineRef.current
        const settingsSnapshot = previewSettingsRef.current
        const isAnimating = animateRef.current

        if (isAnimating) {
          if (hoverStart < 0) {
            hoverStart = now
            prevBeatTime = -1
          }
          const beatTime = (now - hoverStart) / 1000
          const musicLoop = musicLoopRef.current
          if (musicLoop?.frames.length) {
            // Loop the clip forever so the animation never stops.
            const index = Math.floor(beatTime * PREVIEW_LOOP_FPS) % musicLoop.frames.length
            const frame = musicLoop.frames[index]!
            engine.renderFrameAtTime({
              timeSec: beatTime,
              audio: { ...frame.reactive, time: beatTime },
              frequencyData: frame.frequencyData,
              waveformData: frame.waveformData ?? null,
              waveformDataL: frame.waveformDataL ?? null,
              waveformDataR: frame.waveformDataR ?? null,
              sampleRate: musicLoop.sampleRate,
              fftSize: musicLoop.fftSize,
              bandPulses: frame.bandPulses ?? null,
            })
            rafId = requestAnimationFrame(renderLoop)
            return
          }
          const sample = sampleSyntheticBeat(beatTime, settingsSnapshot.projectBpm, prevBeatTime)
          prevBeatTime = beatTime
          engine.renderFrameAtTime({
            timeSec: beatTime,
            audio: sample.audio,
            frequencyData: sample.frequencyData,
            waveformData: sample.waveformData,
            waveformDataL: sample.waveformDataL,
            waveformDataR: sample.waveformDataR,
            sampleRate: PREVIEW_SAMPLE_RATE,
            fftSize: PREVIEW_FFT_SIZE,
          })
        } else {
          hoverStart = -1
          engine.renderFrameAtTime({
            timeSec: 0,
            audio: { ...EMPTY_AUDIO },
            frequencyData: SILENT_FREQUENCY_DATA,
            sampleRate: PREVIEW_SAMPLE_RATE,
            fftSize: PREVIEW_FFT_SIZE,
          })
          // Idle cards show one still frame; hover restarts the loop.
          looping = false
          return
        }
      }

      rafId = requestAnimationFrame(renderLoop)
    }

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      engineReady = false
      resizeObserver.disconnect()
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }, [previewSettings, visible])

  return (
    <div
      ref={containerRef}
      className={cn('fill-frame', className)}
      aria-hidden
    />
  )
}
