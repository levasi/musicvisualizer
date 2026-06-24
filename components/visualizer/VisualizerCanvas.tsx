'use client'

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { renderPreset } from '@/components/visualizer/presets'
import type { AnalyserFrame, LegacyVisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { usePreviewViewport } from '@/lib/hooks/usePreviewViewport'

export interface VisualizerCanvasHandle {
  getCanvas: () => HTMLCanvasElement | null
  resizeCanvas: () => void
  draw: () => void
}

interface VisualizerCanvasProps {
  preset: LegacyVisualizerPreset
  settings: VisualizerSettings
  frame: AnalyserFrame | null
  isPlaying: boolean
  albumImageUrl?: string | null
  className?: string
}

const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1

export const VisualizerCanvas = forwardRef<VisualizerCanvasHandle, VisualizerCanvasProps>(
  function VisualizerCanvas(
    { preset, settings, frame, isPlaying, albumImageUrl, className },
    ref,
  ) {
    const { outerRef, boxSize, boxStyle, isReady, updateSize } = usePreviewViewport(
      () => settings.aspectRatio,
    )
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const [albumImage, setAlbumImage] = useState<HTMLImageElement | null>(null)
    const animationIdRef = useRef(0)

    const resizeCanvas = useCallback(() => {
      const canvas = canvasRef.current
      if (!canvas || !isReady) return

      const { width: logicalW, height: logicalH } = boxSize
      canvas.width = logicalW * dpr
      canvas.height = logicalH * dpr
      canvas.style.width = `${logicalW}px`
      canvas.style.height = `${logicalH}px`

      const ctx = canvas.getContext('2d')
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }, [boxSize, isReady])

    const draw = useCallback(() => {
      const canvas = canvasRef.current
      if (!canvas) return

      const ctx = canvas.getContext('2d')
      if (!ctx || !frame?.bands) return

      const width = canvas.width / dpr
      const height = canvas.height / dpr

      renderPreset(preset, {
        ctx,
        width,
        height,
        frame,
        settings,
        albumImage,
      })
    }, [albumImage, frame, preset, settings])

    const resizeCanvasWithUpdate = useCallback(() => {
      updateSize()
      resizeCanvas()
    }, [resizeCanvas, updateSize])

    useImperativeHandle(
      ref,
      () => ({
        getCanvas: () => canvasRef.current,
        resizeCanvas: resizeCanvasWithUpdate,
        draw,
      }),
      [draw, resizeCanvasWithUpdate],
    )

    useEffect(() => {
      if (!albumImageUrl) {
        setAlbumImage(null)
        return
      }
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => setAlbumImage(img)
      img.src = albumImageUrl
    }, [albumImageUrl])

    useEffect(() => {
      resizeCanvas()
    }, [preset, settings.aspectRatio, boxSize, resizeCanvas])

    useEffect(() => {
      if (isReady) resizeCanvas()
    }, [isReady, resizeCanvas])

    useEffect(() => {
      updateSize()
      resizeCanvas()
      const loop = () => {
        if (isPlaying && frame) {
          draw()
        }
        animationIdRef.current = requestAnimationFrame(loop)
      }
      animationIdRef.current = requestAnimationFrame(loop)
      return () => cancelAnimationFrame(animationIdRef.current)
    }, [draw, frame, isPlaying, resizeCanvas, updateSize])

    return (
      <div
        ref={outerRef}
        className={`preview-viewport visualizer-canvas-container ${className ?? ''}`}
      >
        <div
          className="preview-canvas-box"
          style={{
            ...boxStyle,
            backgroundColor: settings.backgroundColor,
            backgroundImage: settings.backgroundImage
              ? `url(${settings.backgroundImage})`
              : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <canvas ref={canvasRef} aria-label="Music visualizer canvas" />
        </div>
      </div>
    )
  },
)
