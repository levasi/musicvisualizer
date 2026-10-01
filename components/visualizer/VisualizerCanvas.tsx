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
import { CanvasThirdsGrid } from '@/components/visualizer/CanvasThirdsGrid'

export interface VisualizerCanvasHandle {
  getCanvas: () => HTMLCanvasElement | null
  resizeCanvas: () => void
  resetView: () => void
  draw: () => void
}

interface VisualizerCanvasProps {
  preset: LegacyVisualizerPreset
  settings: VisualizerSettings
  frame: AnalyserFrame | null
  isPlaying: boolean
  albumImageUrl?: string | null
  showThirdsGrid?: boolean
  className?: string
}

const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1

export const VisualizerCanvas = forwardRef<VisualizerCanvasHandle, VisualizerCanvasProps>(
  function VisualizerCanvas(
    { preset, settings, frame, isPlaying, albumImageUrl, showThirdsGrid = false, className },
    ref,
  ) {
    const {
      viewportRef,
      boxRef,
      canvasBoxRef,
      boxStyle,
      viewTransformStyle,
      boxSize,
      isReady,
      isPanning,
      resetView,
      updateSize,
    } = usePreviewViewport(settings.aspectRatio)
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
        resetView,
        draw,
      }),
      [draw, resizeCanvasWithUpdate, resetView],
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
      if (!isPlaying) {
        draw()
        return
      }
      const loop = () => {
        if (frame) draw()
        animationIdRef.current = requestAnimationFrame(loop)
      }
      animationIdRef.current = requestAnimationFrame(loop)
      return () => cancelAnimationFrame(animationIdRef.current)
    }, [draw, frame, isPlaying, resizeCanvas, updateSize])

    return (
      <div
        ref={viewportRef}
        className={`preview-viewport preview-viewport--size-container visualizer-canvas-container ${isPanning ? 'preview-viewport--panning' : ''} ${className ?? ''}`}
      >
        <div ref={canvasBoxRef} className="relative shrink-0" style={viewTransformStyle}>
          <div
            ref={boxRef}
            className="preview-canvas-box preview-canvas-box--formatted"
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
            <canvas ref={canvasRef} className="block w-full h-full" aria-label="Music visualizer canvas" />
          </div>
          {showThirdsGrid ? <CanvasThirdsGrid /> : null}
        </div>
      </div>
    )
  },
)
