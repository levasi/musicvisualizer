'use client'

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { PixiVisualEngine } from '@/engine/pixi/PixiVisualEngine'
import type { TextLayerTransformPatch } from '@/engine/pixi/PixiTextLayerTransform'
import type { AudioReactiveState, VisualizerSettings } from '@/types/visualizer'
import { usePreviewViewport } from '@/lib/hooks/usePreviewViewport'
import { useShaderPresets } from '@/lib/hooks/useShaderPresets'
import { useObject3DTemplates } from '@/lib/hooks/useObject3DTemplates'
import { CanvasThirdsGrid } from '@/components/visualizer/CanvasThirdsGrid'

export interface VisualizerPixiHandle {
  loadImage: (url: string, layerId?: string) => void
  captureFrame: () => Promise<Blob | null>
  getCanvas: () => HTMLCanvasElement | null
  resize: () => void
  resetView: () => void
  updateFrame: (
    audio: AudioReactiveState,
    frequencyData: Uint8Array | null,
    sampleRate?: number,
    fftSize?: number,
    waveformData?: Uint8Array | null,
    waveformDataL?: Uint8Array | null,
    waveformDataR?: Uint8Array | null,
  ) => void
}

interface VisualizerPixiProps {
  settings: VisualizerSettings
  audio: AudioReactiveState
  frequencyData: Uint8Array | null
  sampleRate?: number
  fftSize?: number
  isPlaying: boolean
  /** Freeze the preview RAF loop (export) so Remotion can use the GPU. */
  suspended?: boolean
  transparent?: boolean
  className?: string
  layerSelection?: boolean
  showThirdsGrid?: boolean
  layerSnapEnabled?: boolean
  onLayerSelect?: (layerId: string | null, options?: { additive?: boolean }) => void
  onLayerTransform?: (layerId: string, patch: TextLayerTransformPatch) => void
}

export const VisualizerPixi = forwardRef<VisualizerPixiHandle, VisualizerPixiProps>(
  function VisualizerPixi(
    {
      settings,
      audio,
      frequencyData,
      sampleRate,
      fftSize,
      isPlaying,
      suspended = false,
      transparent,
      className,
      layerSelection,
      showThirdsGrid = false,
      layerSnapEnabled = false,
      onLayerSelect,
      onLayerTransform,
    },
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
    const { presets: shaderPresets } = useShaderPresets()
    const { templates: object3dTemplates } = useObject3DTemplates()
    const [engineEpoch, setEngineEpoch] = useState(0)
    const engineRef = useRef<PixiVisualEngine | null>(null)
    const settingsRef = useRef(settings)
    const layerSnapEnabledRef = useRef(layerSnapEnabled)
    const onLayerSelectRef = useRef(onLayerSelect)
    const onLayerTransformRef = useRef(onLayerTransform)
    const shaderPresetsRef = useRef(shaderPresets)
    const object3dTemplatesRef = useRef(object3dTemplates)
    const isPlayingRef = useRef(isPlaying)
    const suspendedRef = useRef(suspended)
    settingsRef.current = settings
    layerSnapEnabledRef.current = layerSnapEnabled
    onLayerSelectRef.current = onLayerSelect
    onLayerTransformRef.current = onLayerTransform
    shaderPresetsRef.current = shaderPresets
    object3dTemplatesRef.current = object3dTemplates
    isPlayingRef.current = isPlaying
    suspendedRef.current = suspended

    const resize = useCallback(() => {
      updateSize()
      void boxRef.current?.offsetWidth
      engineRef.current?.resize()
    }, [updateSize])

    useImperativeHandle(
      ref,
      () => ({
        loadImage: (url: string, layerId?: string) => engineRef.current?.loadImage(url, layerId),
        captureFrame: () => engineRef.current?.captureFrame() ?? Promise.resolve(null),
        getCanvas: () => engineRef.current?.getCanvas() ?? null,
        resize,
        resetView,
        updateFrame: (
          audio,
          frequencyData,
          sampleRate,
          fftSize,
          waveformData,
          waveformDataL,
          waveformDataR,
        ) => {
          engineRef.current?.setAudio(
            audio,
            frequencyData ?? undefined,
            sampleRate,
            fftSize,
            waveformData,
            waveformDataL,
            waveformDataR,
          )
        },
      }),
      [resize, resetView],
    )

    useEffect(() => {
      if (!isReady || !boxRef.current) return

      let disposed = false
      let engine: PixiVisualEngine | null = null
      const onContextLost = (event: Event) => {
        event.preventDefault()
        // Remount engine after browser kills the WebGL context (common after Remotion export).
        setEngineEpoch((epoch) => epoch + 1)
      }

      // Start Pixi one frame after the first paint, so the page (and the editor tour's welcome
      // card) shows before WebGL setup and the first heavy frame block the main thread.
      let timeoutId = 0
      const rafId = requestAnimationFrame(() => {
        timeoutId = window.setTimeout(startEngine, 0)
      })

      function startEngine() {
        if (disposed || !boxRef.current) return
        const created = new PixiVisualEngine({
          container: boxRef.current,
          settings: settingsRef.current,
          transparent,
          enableLayerSelection: layerSelection,
          onLayerSelect: (layerId, options) => onLayerSelectRef.current?.(layerId, options),
          onLayerTransform: (layerId, patch) => onLayerTransformRef.current?.(layerId, patch),
        })

        engine = created

        void created.ready().then(() => {
          const engine = created
          if (disposed) {
            engine.dispose()
            return
          }
          engine.setAudio(audio, frequencyData ?? undefined, sampleRate, fftSize)
          engine.setShaderPresets(shaderPresetsRef.current)
          engine.setObject3DTemplates(object3dTemplatesRef.current)
          engine.setLayerSelection(
            !!layerSelection,
            layerSelection
              ? (layerId, options) => onLayerSelectRef.current?.(layerId, options)
              : undefined,
            layerSelection
              ? (layerId, patch) => onLayerTransformRef.current?.(layerId, patch)
              : undefined,
          )
          engine.setLayerSnapEnabled(!!layerSnapEnabledRef.current)
          engine.resize()
          engine.setExportFrozen(!!suspendedRef.current)
          engine.setPlaybackActive(isPlayingRef.current && !suspendedRef.current)
          engineRef.current = engine

          engine.getCanvas()?.addEventListener('webglcontextlost', onContextLost)
        })
      }

      return () => {
        disposed = true
        cancelAnimationFrame(rafId)
        window.clearTimeout(timeoutId)
        const current = engineRef.current
        engineRef.current = null
        current?.getCanvas()?.removeEventListener('webglcontextlost', onContextLost)
        current?.dispose()
        // Always dispose the local instance if ready() never assigned it.
        if (engine && current !== engine) engine.dispose()
      }
    }, [isReady, transparent, layerSelection, engineEpoch])

    useEffect(() => {
      if (!layerSelection) return

      const onDocumentPointerDown = (event: PointerEvent) => {
        const selected =
          settingsRef.current.selectedLayerId
          || (settingsRef.current.selectedLayerIds?.length ?? 0) > 0
        if (!selected) return
        const target = event.target
        if (!(target instanceof Node)) return
        if (boxRef.current?.contains(target)) return
        if (target instanceof Element && target.closest('[data-editor-chrome]')) return
        engineRef.current?.deselectLayer()
      }

      document.addEventListener('pointerdown', onDocumentPointerDown)
      return () => document.removeEventListener('pointerdown', onDocumentPointerDown)
    }, [layerSelection])

    useEffect(() => {
      engineRef.current?.setLayerSelection(
        !!layerSelection,
        layerSelection
          ? (layerId, options) => onLayerSelectRef.current?.(layerId, options)
          : undefined,
        layerSelection
          ? (layerId, patch) => onLayerTransformRef.current?.(layerId, patch)
          : undefined,
      )
    }, [layerSelection])

    useEffect(() => {
      engineRef.current?.setLayerSnapEnabled(!!layerSnapEnabled)
    }, [layerSnapEnabled])

    useEffect(() => {
      // Avoid pushing React settings into the engine mid-drag — the transform
      // layer already previews via dragPreview, and a settings sync can fight
      // the pointer path and amplify update loops.
      if (engineRef.current?.isLayerDragging()) return
      engineRef.current?.setSettings(settings)
    }, [settings])

    useEffect(() => {
      engineRef.current?.setShaderPresets(shaderPresets)
    }, [shaderPresets])

    useEffect(() => {
      engineRef.current?.setObject3DTemplates(object3dTemplates)
    }, [object3dTemplates])

    useEffect(() => {
      const engine = engineRef.current
      if (!engine) return
      engine.setExportFrozen(suspended)
      engine.setPlaybackActive(isPlaying && !suspended)
    }, [isPlaying, suspended])

    useEffect(() => {
      const url = settings.artworkImage || settings.backgroundImage
      if (url && engineRef.current) engineRef.current.loadImage(url)
    }, [settings.artworkImage, settings.backgroundImage])

    useEffect(() => {
      const run = () => {
        updateSize()
        engineRef.current?.resize()
      }
      run()
      requestAnimationFrame(run)
    }, [boxSize.height, boxSize.width, settings.aspectRatio, updateSize])

    return (
      <div
        ref={viewportRef}
        role="img"
        className={`preview-viewport ${transparent ? 'preview-viewport-transparent' : ''} ${layerSelection ? 'preview-viewport-selectable' : ''} ${isPanning ? 'preview-viewport-panning' : ''} ${className ?? ''}`}
        aria-label="Music visualizer preview"
      >
        <div ref={canvasBoxRef} className="preview-canvas-box" style={viewTransformStyle}>
          <div
            ref={boxRef}
            className="preview-canvas-box-formatted"
            style={boxStyle}
          />
          {showThirdsGrid ? <CanvasThirdsGrid /> : null}
        </div>
      </div>
    )
  },
)
