'use client'

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import dynamic from 'next/dynamic'
import type {
  AnalyserFrame,
  AudioReactiveState,
  LegacyVisualizerPreset,
  MusicVisualizerProps,
  VisualizerAPI,
  VisualizerPreset,
  VisualizerSettings,
} from '@/types/visualizer'
import { isCinematicPreset } from '@/types/visualizer'
import type { ImageLayer, VideoLayer } from '@/types/layers'
import { updateLayer } from '@/layers/shared/layers'
import { selectOnlyLayer } from '@/layers/shared/layerSelection'
import { createEmptyReactive } from '@/features/audio/audioAnalysis'
import type { MusicVisualizerProject } from '@/types/project'
import { getDefaultTrackByUrl } from '@/features/audio/defaultTracks'
import { projectAudioToFile } from '@/features/project/projectFile'
import { cloneVisualizerSettings } from '@/features/project/settingsClone'
import { useVisualizerSettings } from '@/lib/hooks/useVisualizerSettings'
import { useAudioAnalyzer } from '@/lib/hooks/useAudioAnalyzer'
import { useAudioReactive } from '@/lib/hooks/useAudioReactive'
import {
  projectLayersNeedReactive,
  projectLayersNeedStereo,
} from '@/layers/registry'
import { useVisualizationExport, type ExportStatus } from '@/lib/hooks/useVisualizationExport'
import type { ImageExportOptions, VideoExportOptions } from '@/types/export'
import { useFullscreenPreview } from '@/lib/hooks/useFullscreenPreview'
import { VisualizerCanvas, type VisualizerCanvasHandle } from '@/components/visualizer/VisualizerCanvas'
import { AudioPlayer } from '@/components/visualizer/AudioPlayer'
import { PreviewFullscreenButton } from '@/components/visualizer/PreviewFullscreenButton'
import { Button } from '@/components/ui/button'
import type { VisualizerPixiHandle } from '@/components/visualizer/VisualizerPixi'
import styles from './MusicVisualizer.module.css'

const VisualizerPixi = dynamic(
  () => import('@/components/visualizer/VisualizerPixi').then((m) => m.VisualizerPixi),
  { ssr: false },
)

export interface MusicVisualizerHandle extends VisualizerAPI {
  loadSettings: (next: VisualizerSettings) => void
  loadFile: (file: File) => Promise<void>
  clearAudio: () => void
  applyProject: (project: MusicVisualizerProject) => Promise<void>
  getAudioBlob: () => Promise<{ blob: Blob; name: string } | null>
  getBands: () => import('@/types/visualizer').FrequencyBands
  getReactive: () => AudioReactiveState
  getFrequencyFrame: () => import('@/types/frequencySpectrum').FrequencySpectrumFrame | null
  captureFrame: () => Promise<Blob | null>
  stopExportEarly: () => Promise<void>
  exportStatus: ExportStatus
  exportProgress: number
  exportError: string | null
  exportSuccessMessage: string | null
  clearExportSuccessMessage: () => void
  clearExportError: () => void
  supportsRemotionExport: boolean
  getAudioDuration: () => number
  isExporting: boolean
  isReady: boolean
  state: import('@/lib/hooks/useAudioAnalyzer').AudioAnalyzerState
  fileName: string
  seek: (ratio: number) => void
  beginScrub: () => void
  endScrub: () => void
  playbackVolume: number
  playbackMuted: boolean
  playbackLoop: boolean
  setPlaybackVolume: (v: number) => void
  togglePlaybackMute: () => void
  togglePlaybackLoop: () => void
  isFullscreen: boolean
  isFullscreenSupported: boolean
  resetCanvasView: () => void
}

export interface MusicVisualizerComponentProps extends MusicVisualizerProps {
  className?: string
  children?: ReactNode
  onReady?: () => void
  onPlaying?: () => void
  onPaused?: () => void
  onTimeupdate?: (payload: { currentTime: number; duration: number; progress: number }) => void
  onEnded?: () => void
  onUpdatePreset?: (preset: VisualizerPreset) => void
  onUpdateSettings?: (settings: Partial<VisualizerSettings>) => void
  onLayerSelect?: (layerId: string | null, options?: { additive?: boolean }) => void
  onLayerTransform?: (layerId: string, patch: import('@/engine/pixi/PixiTextLayerTransform').TextLayerTransformPatch) => void
  showThirdsGrid?: boolean
  layerSnapEnabled?: boolean
}

export const MusicVisualizer = forwardRef<MusicVisualizerHandle, MusicVisualizerComponentProps>(
  function MusicVisualizer(
    {
      audioUrl = null,
      preset: presetProp = 'neon-pulse',
      settings: settingsProp = {},
      showControls = true,
      embedMode = false,
      className,
      children,
      onReady,
      onPlaying,
      onPaused,
      onTimeupdate,
      onUpdatePreset,
      onUpdateSettings,
      onLayerSelect,
      onLayerTransform,
      showThirdsGrid = false,
      layerSnapEnabled = false,
    },
    ref,
  ) {
    const { settings, preset, updateSettings, setPreset, loadSettings: replaceSettings } = useVisualizerSettings({
      ...settingsProp,
    })

    const analyzer = useAudioAnalyzer({
      smoothing: () => settings.smoothing,
      enableStereo: () => projectLayersNeedStereo(settings.layers ?? []),
    })
    const audioReactive = useAudioReactive({
      smoothing: () => settings.smoothing,
      essentiaEnabled: () =>
        settings.essentiaEnabled && projectLayersNeedReactive(settings.layers ?? []),
      essentiaAnalysisHz: () => settings.essentiaAnalysisHz,
      kickSensitivity: () => settings.kickSensitivity,
      kickFrequencyHz: () => settings.kickFrequencyHz,
      kickBandHalfWidthHz: () => settings.kickBandHalfWidthHz,
      snareSensitivity: () => settings.snareSensitivity,
      snareFrequencyHz: () => settings.snareFrequencyHz,
      snareBandHalfWidthHz: () => settings.snareBandHalfWidthHz,
    })

    const audioElRef = useRef<HTMLAudioElement | null>(null)
    const previewRef = useRef<HTMLDivElement | null>(null)
    const pixiRef = useRef<VisualizerPixiHandle | null>(null)
    const canvasRef = useRef<VisualizerCanvasHandle | null>(null)

    const [fileName, setFileName] = useState('')
    const [albumArtUrl, setAlbumArtUrl] = useState<string | null>(null)
    const [currentFrame, setCurrentFrame] = useState<AnalyserFrame | null>(null)
    const currentFrameRef = useRef<AnalyserFrame | null>(null)
    /** Remount WebGL preview after Remotion export — second Pixi context can kill the live canvas. */
    const [previewEpoch, setPreviewEpoch] = useState(0)
    const wasExportingRef = useRef(false)

    const emptyReactive = useMemo(() => createEmptyReactive(), [])
    const useWebGL = settings.renderMode === 'webgl'

    const legacyPreset: LegacyVisualizerPreset = isCinematicPreset(preset) ? 'circular' : preset
    const transparentEmbed = embedMode && settings.embedDisplayMode === 'transparent'

    const getExportCanvas = useCallback((): HTMLCanvasElement | null => {
      if (useWebGL) return pixiRef.current?.getCanvas() ?? null
      return canvasRef.current?.getCanvas() ?? null
    }, [useWebGL])

    const {
      status: exportStatus,
      progress: exportProgress,
      error: exportError,
      successMessage: exportSuccessMessage,
      clearSuccessMessage: clearExportSuccessMessage,
      clearError: clearExportError,
      exportFullVideo: runExport,
      exportImage: runImageExport,
      stopExportEarly,
      isExporting,
    } = useVisualizationExport({
      getCanvas: getExportCanvas,
      getAudioElement: () => audioElRef.current,
      getAudioBlob: () => analyzerRef.current.getAudioBlob(),
      getSettings: () => settingsRef.current,
      isReady: () => analyzer.state.isReady,
      play: () => analyzer.play(),
      pause: () => analyzer.pause(),
      restart: () => analyzer.restart(),
      seekStart: () => {
        if (audioElRef.current) audioElRef.current.currentTime = 0
      },
      preferRemotion: useWebGL,
    })

    const exportFullVideo = useCallback(
      async (options: VideoExportOptions) => {
        analyzer.pause()
        await runExport(options)
      },
      [analyzer.pause, runExport],
    )

    const exportImage = useCallback(
      async (options: ImageExportOptions) => {
        analyzer.pause()
        await runImageExport(options)
      },
      [analyzer.pause, runImageExport],
    )

    const { isFullscreen, isSupported, toggle: toggleFullscreen } = useFullscreenPreview(previewRef)

    const rafIdRef = useRef(0)
    const pushPreviewFrameRef = useRef<(playing: boolean) => void>(() => {})
    const settingsRef = useRef(settings)
    const analyzerRef = useRef(analyzer)
    const audioReactiveRef = useRef(audioReactive)
    settingsRef.current = settings
    analyzerRef.current = analyzer
    audioReactiveRef.current = audioReactive

    const resizePreview = useCallback(() => {
      const run = () => {
        pixiRef.current?.resize()
        canvasRef.current?.resizeCanvas()
      }
      run()
      requestAnimationFrame(() => {
        run()
        requestAnimationFrame(run)
      })
    }, [])

    const reloadEngineImages = useCallback(() => {
      if (!useWebGL) return
      if (settings.backgroundImage) {
        pixiRef.current?.loadImage(settings.backgroundImage)
      }
      for (const layer of settings.layers ?? []) {
        if (layer.type === 'image') {
          const url = (layer as ImageLayer).imageUrl
          if (url) pixiRef.current?.loadImage(url, layer.id)
          continue
        }
        if (layer.type === 'video') {
          const url = (layer as VideoLayer).videoUrl
          if (url) pixiRef.current?.loadImage(url, layer.id)
        }
      }
    }, [settings.backgroundImage, settings.layers, useWebGL])

    const loadAudioUrl = useCallback(
      async (url: string, displayName?: string) => {
        setFileName(
          displayName ??
          getDefaultTrackByUrl(url)?.name ??
          (url.split('/').pop() ?? 'Remote track'),
        )
        audioReactiveRef.current.reset()
        await analyzerRef.current.loadFromUrl(url, {
          cacheName:
            displayName ??
            getDefaultTrackByUrl(url)?.name ??
            url.split('/').pop() ??
            'Remote track',
        })
      },
      [],
    )

    const onFileSelect = useCallback(
      async (file: File) => {
        setFileName(file.name)
        setAlbumArtUrl(null)
        audioReactiveRef.current.reset()
        await analyzerRef.current.loadFromFile(file)
      },
      [],
    )

    const clearAudio = useCallback(() => {
      analyzerRef.current.clearLoadedAudio()
      setFileName('')
      setAlbumArtUrl(null)
      audioReactiveRef.current.reset()
    }, [])

    const applyProject = useCallback(
      async (project: MusicVisualizerProject) => {
        audioReactiveRef.current.reset()
        if (project.audio) {
          await onFileSelect(await projectAudioToFile(project.audio))
        } else if (audioUrl) {
          await loadAudioUrl(audioUrl)
        }
        reloadEngineImages()
        // Soft-nav from the gallery can leave a dead first WebGL context (card Pixi
        // apps disposing at the same time) and/or a 0×0 mobile stage. Remeasure and
        // remount like post-export recovery so the preview isn't stuck white.
        resizePreview()
        requestAnimationFrame(() => {
          resizePreview()
          window.setTimeout(() => {
            setPreviewEpoch((epoch) => epoch + 1)
          }, 50)
        })
      },
      [audioUrl, loadAudioUrl, onFileSelect, reloadEngineImages, resizePreview],
    )

    const loadImage = useCallback(
      (url: string, layerId?: string) => {
        setAlbumArtUrl(url)
        const layers = settings.layers ?? []
        const targetId =
          layerId ??
          settings.selectedLayerId ??
          layers.find((l) => l.type === 'image')?.id
        if (targetId) {
          updateSettings({
            layers: updateLayer(layers, targetId, { imageUrl: url }),
            ...selectOnlyLayer(targetId),
          })
        } else {
          updateSettings({ artworkImage: url })
        }
        pixiRef.current?.loadImage(url, targetId)
      },
      [settings.layers, settings.selectedLayerId, updateSettings],
    )

    const spectrumMeta = useMemo(() => {
      const ctx = analyzer.audioContext
      const node = analyzer.analyser
      return {
        sampleRate: ctx?.sampleRate ?? 44100,
        fftSize: node?.fftSize ?? 2048,
      }
    }, [analyzer.audioContext, analyzer.analyser])

    const canvasIsBlank = useWebGL && (settings.layers ?? []).length === 0

    const seekWithReset = useCallback(
      (ratio: number) => {
        const prev = audioElRef.current?.currentTime ?? 0
        analyzerRef.current.seek(ratio)
        const next = audioElRef.current?.currentTime ?? ratio * (analyzerRef.current.state.duration || 0)
        if (next < prev - 0.05) {
          audioReactiveRef.current.reset()
        }
        pushPreviewFrameRef.current?.(false)
      },
      [],
    )

    const beginScrub = useCallback(() => {
      analyzerRef.current.beginScrub()
    }, [])

    const endScrub = useCallback(() => {
      analyzerRef.current.endScrub()
    }, [])

    useEffect(() => {
      if (presetProp) setPreset(presetProp)
    }, [presetProp, setPreset])

    useEffect(() => {
      if (!settingsProp || Object.keys(settingsProp).length === 0) return
      if (Array.isArray((settingsProp as VisualizerSettings).layers)) {
        replaceSettings(settingsProp as VisualizerSettings)
        return
      }
      updateSettings(settingsProp)
    }, [settingsProp, replaceSettings, updateSettings])

    useEffect(() => {
      audioReactiveRef.current.reset()
    }, [settings.projectBpm])

    useEffect(() => {
      resizePreview()
      requestAnimationFrame(() => resizePreview())
    }, [isFullscreen, resizePreview])

    const attachAudioElementRef = useCallback((el: HTMLAudioElement | null) => {
      audioElRef.current = el
      if (el) analyzerRef.current.attachAudioElement(el)
    }, [])

    useEffect(() => {
      if (analyzer.state.isPlaying) onPlaying?.()
      else onPaused?.()
    }, [analyzer.state.isPlaying, onPaused, onPlaying])

    useEffect(() => {
      if (!onTimeupdate || !analyzer.state.isPlaying) return
      let rafId = 0
      const pushTimeupdate = () => {
        const a = analyzerRef.current
        onTimeupdate({
          currentTime: a.state.currentTime,
          duration: a.state.duration,
          progress: a.state.progress,
        })
        rafId = requestAnimationFrame(pushTimeupdate)
      }
      rafId = requestAnimationFrame(pushTimeupdate)
      return () => cancelAnimationFrame(rafId)
    }, [onTimeupdate, analyzer.state.isPlaying])

    const pushPreviewFrame = useCallback(
      (playing: boolean) => {
        const a = analyzerRef.current
        const ar = audioReactiveRef.current
        const s = settingsRef.current
        a.sampleFrame(s.sensitivity)
        const ctx = a.audioContext
        const node = a.analyser
        // Before first play there is no audio graph yet: still push a silent frame when paused.
        if (playing && (!ctx || !node)) return
        const sampleRate = ctx?.sampleRate ?? 44100
        const fftSize = node?.fftSize ?? a.waveformData.length
        // Read the element directly: `state.currentTime` only syncs on timeupdate (~4 Hz).
        const time = audioElRef.current?.currentTime ?? a.state.currentTime

        if (playing) {
          ar.sample(
            a.frequencyData,
            a.waveformData,
            sampleRate,
            fftSize,
            s.sensitivity,
            s.kickSensitivity ?? 1,
            s.kickFrequencyHz ?? 60,
            s.kickBandHalfWidthHz ?? 25,
            s.snareSensitivity ?? 1,
            s.snareFrequencyHz ?? 220,
            s.snareBandHalfWidthHz ?? 100,
            s.projectBpm ?? 0,
            time,
            a.floatWaveformData,
          )
          pixiRef.current?.updateFrame(
            ar.smoothed,
            a.frequencyData,
            sampleRate,
            fftSize,
            a.waveformData,
            a.waveformDataL,
            a.waveformDataR,
          )
          if (!useWebGL) {
            const frame: AnalyserFrame = {
              frequencyData: a.frequencyData,
              waveformData: a.waveformData,
              bands: { ...a.smoothedBands },
              reactive: { ...ar.smoothed },
              time,
            }
            currentFrameRef.current = frame
            setCurrentFrame(frame)
          }
          return
        }

        pixiRef.current?.updateFrame(
          { ...ar.smoothed, time },
          a.frequencyData,
          sampleRate,
          fftSize,
          a.waveformData,
          a.waveformDataL,
          a.waveformDataR,
        )
      },
      [useWebGL],
    )
    pushPreviewFrameRef.current = pushPreviewFrame

    useEffect(() => {
      if (isExporting) {
        cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = 0
        wasExportingRef.current = true
        return
      }

      if (wasExportingRef.current) {
        wasExportingRef.current = false
        // Remount after export so the live WebGL context is recreated.
        setPreviewEpoch((epoch) => epoch + 1)
      }

      const playing = analyzer.state.isPlaying
      if (!playing) {
        if (analyzer.state.isReady) pushPreviewFrame(false)
        return
      }

      const animationLoop = () => {
        pushPreviewFrameRef.current(true)
        rafIdRef.current = requestAnimationFrame(animationLoop)
      }
      rafIdRef.current = requestAnimationFrame(animationLoop)
      return () => {
        cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = 0
      }
    }, [analyzer.state.isPlaying, analyzer.state.isReady, isExporting, previewEpoch, pushPreviewFrame])

    useEffect(() => {
      onReady?.()
      // Mount-only: signal readiness to studio (analyzer disposed on page leave).
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
      const isEditableTarget = (target: EventTarget | null) => {
        if (!(target instanceof HTMLElement)) return false
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return true
        if (target instanceof HTMLSelectElement) return true
        if (target.isContentEditable) return true
        return !!target.closest('[contenteditable="true"], [role="dialog"]')
      }

      const onKeyDown = (e: KeyboardEvent) => {
        if (isEditableTarget(e.target)) return

        if (e.key === 'f' || e.key === 'F') {
          e.preventDefault()
          void toggleFullscreen()
          return
        }

        if (e.key !== ' ' && e.code !== 'Space') return
        e.preventDefault()
        const analyzer = analyzerRef.current
        if (!analyzer.state.isReady) return
        if (analyzer.state.isPlaying) analyzer.pause()
        else void analyzer.play()
      }

      window.addEventListener('keydown', onKeyDown)
      return () => window.removeEventListener('keydown', onKeyDown)
    }, [toggleFullscreen])

    const api: VisualizerAPI = useMemo(
      () => ({
        play: () => analyzerRef.current.play(),
        pause: () => analyzerRef.current.pause(),
        restart: () => analyzerRef.current.restart(),
        loadAudio: loadAudioUrl,
        loadImage,
        setPreset: (p: VisualizerPreset) => {
          setPreset(p)
          onUpdatePreset?.(p)
        },
        setIntensity: (value: number) => {
          updateSettings({ intensity: value })
          onUpdateSettings?.({ intensity: value })
        },
        updateSettings: (s: Partial<VisualizerSettings>) => {
          updateSettings(s)
          onUpdateSettings?.(s)
        },
        loadSettings: (next: VisualizerSettings) => {
          replaceSettings(next)
        },
        toggleFullscreen,
        exportFullVideo,
        exportImage,
        stopExport: stopExportEarly,
        getState: () => ({
          preset,
          settings: cloneVisualizerSettings(settings),
        }),
      }),
      [
        exportFullVideo,
        exportImage,
        loadAudioUrl,
        loadImage,
        onUpdatePreset,
        onUpdateSettings,
        preset,
        setPreset,
        settings,
        stopExportEarly,
        toggleFullscreen,
        updateSettings,
        replaceSettings,
      ],
    )

    useImperativeHandle(
      ref,
      () => ({
        ...api,
        loadFile: onFileSelect,
        clearAudio,
        applyProject,
        getAudioBlob: () => analyzerRef.current.getAudioBlob(),
        getBands: () => ({ ...analyzerRef.current.smoothedBands }),
        getReactive: () => ({ ...audioReactiveRef.current.reactive }),
        getFrequencyFrame: () => {
          const a = analyzerRef.current
          const ctx = a.audioContext
          const node = a.analyser
          if (!ctx || !node) {
            if (!a.state.isReady) return null
            return {
              data: new Uint8Array(1024),
              sampleRate: 44100,
              fftSize: 2048,
              isActive: false,
            }
          }
          return {
            data: a.frequencyData,
            sampleRate: ctx.sampleRate,
            fftSize: node.fftSize,
            isActive: a.state.isPlaying,
            getDetail: a.sampleDetailSpectrum,
          }
        },
        captureFrame: () => pixiRef.current?.captureFrame() ?? Promise.resolve(null),
        stopExportEarly,
        get exportStatus() {
          return exportStatus
        },
        get exportProgress() {
          return exportProgress
        },
        get exportError() {
          return exportError
        },
        get exportSuccessMessage() {
          return exportSuccessMessage
        },
        clearExportSuccessMessage,
        clearExportError,
        get supportsRemotionExport() {
          return useWebGL
        },
        getAudioDuration: () => analyzerRef.current.state.duration,
        get isExporting() {
          return isExporting
        },
        get isReady() {
          return analyzerRef.current.state.isReady
        },
        get state() {
          return analyzerRef.current.state
        },
        get fileName() {
          return fileName
        },
        seek: seekWithReset,
        beginScrub,
        endScrub,
        get playbackVolume() {
          return analyzerRef.current.playbackVolume
        },
        get playbackMuted() {
          return analyzerRef.current.playbackMuted
        },
        setPlaybackVolume: (v: number) => analyzerRef.current.setPlaybackVolume(v),
        togglePlaybackMute: () => analyzerRef.current.togglePlaybackMute(),
        get playbackLoop() {
          return analyzerRef.current.loopEnabled
        },
        togglePlaybackLoop: () => analyzerRef.current.toggleLoop(),
        get isFullscreen() {
          return isFullscreen
        },
        get isFullscreenSupported() {
          return isSupported
        },
        resetCanvasView: () => {
          pixiRef.current?.resetView()
          canvasRef.current?.resetView()
        },
      }),
      [
        api,
        applyProject,
        exportError,
        exportProgress,
        exportStatus,
        exportSuccessMessage,
        clearExportSuccessMessage,
        clearExportError,
        fileName,
        isExporting,
        isFullscreen,
        isSupported,
        onFileSelect,
        seekWithReset,
        beginScrub,
        endScrub,
        stopExportEarly,
        useWebGL,
      ],
    )

    const rootClassName = [
      'music-visualizer',
      className,
      embedMode ? 'embed-root music-visualizer-embed' : '',
      embedMode && settings.embedDisplayMode === 'minimal' ? `music-visualizer-minimal ${styles.minimalEmbed}` : '',
      transparentEmbed ? 'music-visualizer-transparent' : '',
    ]
      .filter(Boolean)
      .join(' ')

    const previewClassName = [
      'preview-stage',
      styles.previewStageFullscreen,
      isFullscreen ? `preview-stage-fs-active ${styles.previewStageFsActive}` : '',
    ]
      .filter(Boolean)
      .join(' ')

    return (
      <div className={rootClassName}>
        <audio ref={attachAudioElementRef} hidden preload="metadata" />

        <div ref={previewRef} className={previewClassName}>
          {showControls && isSupported ? (
            <div className="preview-stage-toolbar">
              <PreviewFullscreenButton
                isFullscreen={isFullscreen}
                className="preview-stage-toolbar-btn"
                onToggle={() => void toggleFullscreen()}
              />
            </div>
          ) : null}

          {useWebGL ? (
            <VisualizerPixi
              key={previewEpoch}
              ref={pixiRef}
              settings={settings}
              audio={emptyReactive}
              frequencyData={null}
              sampleRate={spectrumMeta.sampleRate}
              fftSize={spectrumMeta.fftSize}
              isPlaying={analyzer.state.isPlaying}
              suspended={isExporting}
              transparent={transparentEmbed}
              layerSelection={!!onLayerSelect && !embedMode}
              showThirdsGrid={showThirdsGrid}
              layerSnapEnabled={layerSnapEnabled}
              onLayerSelect={onLayerSelect}
              onLayerTransform={onLayerTransform}
              className="fill-frame"
            />
          ) : (
            <VisualizerCanvas
              ref={canvasRef}
              preset={legacyPreset}
              settings={settings}
              frame={currentFrame}
              isPlaying={analyzer.state.isPlaying}
              albumImageUrl={albumArtUrl}
              showThirdsGrid={showThirdsGrid}
              className="fill-frame"
            />
          )}

          {canvasIsBlank && (
            <div className="preview-stage-blank">
              <p className="preview-stage-blank-text">
                Add an image or text layer in the Layers panel
              </p>
            </div>
          )}

          {isFullscreen && (
            <div className="preview-stage-fs-bar">
              <Button
                type="button"
                appButton="preview-fullscreen-play-pause"
                className="preview-stage-fs-play"
                disabled={!analyzer.state.isReady}
                onClick={() =>
                  analyzer.state.isPlaying ? analyzer.pause() : void analyzer.play()
                }
              >
                {analyzer.state.isPlaying ? 'Pause' : 'Play'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                appButton="preview-fullscreen-exit"
                onClick={() => void toggleFullscreen()}
              >
                Exit fullscreen
              </Button>
            </div>
          )}
        </div>

        {showControls && !embedMode && !isFullscreen && (
          children ?? (
            <div className="music-visualizer-controls">
              <AudioPlayer
                isPlaying={analyzer.state.isPlaying}
                isReady={analyzer.state.isReady}
                currentTime={analyzer.state.currentTime}
                duration={analyzer.state.duration}
                progress={analyzer.state.progress}
                fileName={fileName}
                volume={analyzer.playbackVolume}
                muted={analyzer.playbackMuted}
                loopEnabled={analyzer.loopEnabled}
                onPlay={() => void analyzer.play()}
                onPause={() => analyzer.pause()}
                onToggleLoop={() => analyzer.toggleLoop()}
                onSeek={seekWithReset}
                onSeekStart={beginScrub}
                onSeekEnd={endScrub}
                onVolumeChange={(v) => analyzer.setPlaybackVolume(v)}
                onToggleMute={() => analyzer.togglePlaybackMute()}
              />
            </div>
          )
        )}
      </div>
    )
  },
)
