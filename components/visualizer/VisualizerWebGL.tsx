'use client'

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react'
import { VisualEngine } from '@/engine'
import type { AudioReactiveState, CinematicPreset, VisualizerSettings } from '@/types/visualizer'
import { usePreviewViewport } from '@/lib/hooks/usePreviewViewport'

export interface VisualizerWebGLHandle {
  loadImage: (url: string, layerId?: string) => void
  captureFrame: () => Promise<Blob | null>
  getCanvas: () => HTMLCanvasElement | null
  resize: () => void
  updateFrame: (
    audio: AudioReactiveState,
    frequencyData: Uint8Array | null,
    sampleRate?: number,
    fftSize?: number,
  ) => void
}

interface VisualizerWebGLProps {
  preset: CinematicPreset
  settings: VisualizerSettings
  audio: AudioReactiveState
  frequencyData: Uint8Array | null
  sampleRate?: number
  fftSize?: number
  isPlaying: boolean
  transparent?: boolean
  className?: string
}

export const VisualizerWebGL = forwardRef<VisualizerWebGLHandle, VisualizerWebGLProps>(
  function VisualizerWebGL(
    {
      preset,
      settings,
      audio,
      frequencyData,
      sampleRate,
      fftSize,
      isPlaying,
      transparent,
      className,
    },
    ref,
  ) {
    const { viewportRef, boxRef, boxStyle, boxSize, isReady, updateSize } = usePreviewViewport(
      settings.aspectRatio,
    )
    const engineRef = useRef<VisualEngine | null>(null)
    const settingsRef = useRef(settings)
    settingsRef.current = settings

    const resize = useCallback(() => {
      updateSize()
      engineRef.current?.resize()
    }, [updateSize])

    useImperativeHandle(
      ref,
      () => ({
        loadImage: (url: string, layerId?: string) => engineRef.current?.loadImage(url, layerId),
        captureFrame: () => engineRef.current?.captureFrame() ?? Promise.resolve(null),
        getCanvas: () => engineRef.current?.getCanvas() ?? null,
        resize,
        updateFrame: (audio, frequencyData, sampleRate, fftSize) => {
          engineRef.current?.setAudio(
            audio,
            frequencyData ?? undefined,
            sampleRate,
            fftSize,
          )
        },
      }),
      [resize],
    )

    useEffect(() => {
      if (!isReady || !boxRef.current || engineRef.current) return

      const engine = new VisualEngine({
        container: boxRef.current,
        settings: settingsRef.current,
        preset,
        transparent,
      })
      engine.setAudio(audio, frequencyData ?? undefined, sampleRate, fftSize)
      engine.start()
      engineRef.current = engine

      return () => {
        engine.dispose()
        engineRef.current = null
      }
    }, [isReady])

    useEffect(() => {
      engineRef.current?.setPreset(preset)
    }, [preset])

    useEffect(() => {
      engineRef.current?.setSettings(settings)
    }, [settings])

    useEffect(() => {
      const url = settings.artworkImage || settings.backgroundImage
      if (url && engineRef.current) engineRef.current.loadImage(url)
    }, [settings.artworkImage, settings.backgroundImage])

    useEffect(() => {
      engineRef.current?.resize()
    }, [boxSize.height, boxSize.width, settings.aspectRatio])

    useEffect(() => {
      updateSize()
    }, [updateSize])

    return (
      <div
        ref={viewportRef}
        className={`preview-viewport preview-viewport--size-container visualizer-webgl ${transparent ? 'bg-transparent' : ''} ${className ?? ''}`}
        aria-label="Cinematic music visualizer"
      >
        <div
          ref={boxRef}
          className="preview-canvas-box preview-canvas-box--formatted"
          style={boxStyle}
        />
      </div>
    )
  },
)
