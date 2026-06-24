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
import type { ImageLayer } from '@/types/layers'
import { updateLayer } from '@/utils/layers'
import { createEmptyReactive } from '@/utils/audioAnalysis'
import type { MusicVisualizerProject } from '@/types/project'
import { DEFAULT_TRACK_NAME } from '@/utils/defaultTrack'
import { projectAudioToFile } from '@/utils/projectFile'
import { cloneVisualizerSettings } from '@/utils/settingsClone'
import { useVisualizerSettings } from '@/lib/hooks/useVisualizerSettings'
import { useAudioAnalyzer } from '@/lib/hooks/useAudioAnalyzer'
import { useAudioReactive } from '@/lib/hooks/useAudioReactive'
import { useVisualizationExport, type ExportStatus } from '@/lib/hooks/useVisualizationExport'
import { useFullscreenPreview } from '@/lib/hooks/useFullscreenPreview'
import { VisualizerCanvas, type VisualizerCanvasHandle } from '@/components/visualizer/VisualizerCanvas'
import { AudioPlayer } from '@/components/visualizer/AudioPlayer'
import { PreviewFullscreenButton } from '@/components/visualizer/PreviewFullscreenButton'
import type { VisualizerWebGLHandle } from '@/components/visualizer/VisualizerWebGL'
import styles from './MusicVisualizer.module.css'

const VisualizerWebGL = dynamic(
  () => import('@/components/visualizer/VisualizerWebGL').then((m) => m.VisualizerWebGL),
  { ssr: false },
)

export interface MusicVisualizerHandle extends VisualizerAPI {
  loadFile: (file: File) => Promise<void>
  applyProject: (project: MusicVisualizerProject) => Promise<void>
  getAudioBlob: () => Promise<{ blob: Blob; name: string } | null>
  getBands: () => import('@/types/visualizer').FrequencyBands
  getReactive: () => AudioReactiveState
  getFrequencyFrame: () => {
    data: Uint8Array
    sampleRate: number
    fftSize: number
    isActive: boolean
  } | null
  captureFrame: () => Promise<Blob | null>
  stopExportEarly: () => Promise<void>
  exportStatus: ExportStatus
  exportProgress: number
  exportError: string | null
  isExporting: boolean
  isReady: boolean
  state: import('@/lib/hooks/useAudioAnalyzer').AudioAnalyzerState
  fileName: string
  seek: (ratio: number) => void
  playbackVolume: number
  playbackMuted: boolean
  setPlaybackVolume: (v: number) => void
  togglePlaybackMute: () => void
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
}

export const MusicVisualizer = forwardRef<MusicVisualizerHandle, MusicVisualizerComponentProps>(
  function MusicVisualizer(
    {
      audioUrl = null,
      preset: presetProp = 'neon-pulse',
      settings: settingsProp = {},
      autoplay = false,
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
    },
    ref,
  ) {
    const { settings, preset, updateSettings, setPreset } = useVisualizerSettings({
      ...settingsProp,
    })

    const analyzer = useAudioAnalyzer({ smoothing: () => settings.smoothing })
    const audioReactive = useAudioReactive({
      smoothing: () => settings.smoothing,
      essentiaEnabled: () => settings.essentiaEnabled,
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
    const webglRef = useRef<VisualizerWebGLHandle | null>(null)
    const canvasRef = useRef<VisualizerCanvasHandle | null>(null)

    const [fileName, setFileName] = useState('')
    const [albumArtUrl, setAlbumArtUrl] = useState<string | null>(null)
    const [currentFrame, setCurrentFrame] = useState<AnalyserFrame | null>(null)

    const emptyReactive = useMemo(() => createEmptyReactive(), [])
    const useWebGL = settings.renderMode === 'webgl'

    const cinematicPreset = isCinematicPreset(preset) ? preset : 'neon-pulse'
    const legacyPreset: LegacyVisualizerPreset = isCinematicPreset(preset) ? 'circular' : preset
    const transparentEmbed = embedMode && settings.embedDisplayMode === 'transparent'

    const getExportCanvas = useCallback((): HTMLCanvasElement | null => {
      if (useWebGL) return webglRef.current?.getCanvas() ?? null
      return canvasRef.current?.getCanvas() ?? null
    }, [useWebGL])

    const {
      status: exportStatus,
      progress: exportProgress,
      error: exportError,
      exportFullVideo,
      stopExportEarly,
      isExporting,
    } = useVisualizationExport({
      getCanvas: getExportCanvas,
      getAudioElement: () => audioElRef.current,
      getTrackTitle: () => {
        const name = fileName.replace(/\.[^/.]+$/, '').trim()
        return name || 'visualizer'
      },
      isReady: () => analyzer.state.isReady,
      play: () => analyzer.play(),
      pause: () => analyzer.pause(),
      restart: () => analyzer.restart(),
      seekStart: () => {
        if (audioElRef.current) audioElRef.current.currentTime = 0
      },
    })

    const { isFullscreen, isSupported, toggle: toggleFullscreen } = useFullscreenPreview(previewRef)

    const rafIdRef = useRef(0)
    const gesturePlayBoundRef = useRef(false)
    const settingsRef = useRef(settings)
    const analyzerRef = useRef(analyzer)
    const audioReactiveRef = useRef(audioReactive)
    settingsRef.current = settings
    analyzerRef.current = analyzer
    audioReactiveRef.current = audioReactive

    const bindGesturePlay = useCallback(() => {
      if (gesturePlayBoundRef.current || typeof window === 'undefined') return
      gesturePlayBoundRef.current = true
      const resume = async () => {
        document.removeEventListener('click', resume)
        document.removeEventListener('keydown', resume)
        if (analyzer.state.isReady && !analyzer.state.isPlaying) {
          await analyzer.play().catch(() => {})
        }
      }
      document.addEventListener('click', resume, { once: true })
      document.addEventListener('keydown', resume, { once: true })
    }, [analyzer])

    const resizePreview = useCallback(() => {
      requestAnimationFrame(() => {
        webglRef.current?.resize()
        canvasRef.current?.resizeCanvas()
      })
    }, [])

    const reloadEngineImages = useCallback(() => {
      if (!useWebGL) return
      if (settings.backgroundImage) {
        webglRef.current?.loadImage(settings.backgroundImage)
      }
      for (const layer of settings.layers ?? []) {
        if (layer.type !== 'image') continue
        const url = (layer as ImageLayer).imageUrl
        if (url) webglRef.current?.loadImage(url, layer.id)
      }
    }, [settings.backgroundImage, settings.layers, useWebGL])

    const loadAudioUrl = useCallback(
      async (url: string, displayName?: string) => {
        setFileName(
          displayName ??
            (url.includes('reverent-bit')
              ? DEFAULT_TRACK_NAME
              : (url.split('/').pop() ?? 'Remote track')),
        )
        audioReactive.reset()
        await analyzer.loadFromUrl(url)
        if (autoplay) {
          try {
            await analyzer.play()
          } catch {
            bindGesturePlay()
          }
        }
      },
      [analyzer, audioReactive, autoplay, bindGesturePlay],
    )

    const onFileSelect = useCallback(
      async (file: File) => {
        setFileName(file.name)
        setAlbumArtUrl(null)
        audioReactive.reset()
        await analyzer.loadFromFile(file)
        if (autoplay) await analyzer.play()
      },
      [analyzer, audioReactive, autoplay],
    )

    const applyProject = useCallback(
      async (project: MusicVisualizerProject) => {
        audioReactive.reset()
        if (project.audio) {
          await onFileSelect(projectAudioToFile(project.audio))
        } else if (audioUrl) {
          await loadAudioUrl(audioUrl)
        }
        reloadEngineImages()
      },
      [audioReactive, audioUrl, loadAudioUrl, onFileSelect, reloadEngineImages],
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
            selectedLayerId: targetId,
          })
        } else {
          updateSettings({ artworkImage: url })
        }
        webglRef.current?.loadImage(url, targetId)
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
    }, [analyzer.audioContext, analyzer.analyser, analyzer.state.isReady])

    const hasLayerContent = useMemo(
      () =>
        (settings.layers ?? []).some((l) => {
          if (!l.visible) return false
          if (l.type === 'image') return !!(l as ImageLayer).imageUrl
          if (l.type === 'text') return !!(l as import('@/types/layers').TextLayer).text.trim()
          return false
        }),
      [settings.layers],
    )
    const canvasIsBlank = useWebGL && !hasLayerContent

    const seekWithReset = useCallback(
      (ratio: number) => {
        const prev = audioElRef.current?.currentTime ?? 0
        analyzer.seek(ratio)
        if (audioElRef.current && audioElRef.current.currentTime < prev - 0.05) {
          audioReactive.reset()
        }
      },
      [analyzer, audioReactive],
    )

    useEffect(() => {
      if (presetProp) setPreset(presetProp)
    }, [presetProp, setPreset])

    useEffect(() => {
      if (settingsProp && Object.keys(settingsProp).length) {
        updateSettings(settingsProp)
      }
    }, [settingsProp, updateSettings])

    useEffect(() => {
      audioReactive.reset()
    }, [settings.projectBpm, audioReactive])

    useEffect(() => {
      resizePreview()
      requestAnimationFrame(() => resizePreview())
    }, [isFullscreen, resizePreview])

    useEffect(() => {
      if (audioUrl && audioElRef.current) {
        void loadAudioUrl(audioUrl)
      }
    }, [audioUrl, loadAudioUrl])

    useEffect(() => {
      if (analyzer.state.isPlaying) onPlaying?.()
      else onPaused?.()
    }, [analyzer.state.isPlaying, onPaused, onPlaying])

    useEffect(() => {
      onTimeupdate?.({
        currentTime: analyzer.state.currentTime,
        duration: analyzer.state.duration,
        progress: analyzer.state.progress,
      })
    }, [
      analyzer.state.currentTime,
      analyzer.state.duration,
      analyzer.state.progress,
      onTimeupdate,
    ])

    useEffect(() => {
      const audioEl = audioElRef.current
      if (!audioEl) return

      analyzerRef.current.attachAudioElement(audioEl)

      const animationLoop = () => {
        const a = analyzerRef.current
        const ar = audioReactiveRef.current
        const s = settingsRef.current
        const el = audioElRef.current
        const running =
          a.state.isPlaying ||
          !!(el && !el.paused && !el.ended && el.readyState >= 2)

        if (running) {
          a.sampleFrame(s.sensitivity)
          const ctx = a.audioContext
          const node = a.analyser
          if (ctx && node) {
            ar.sample(
              a.frequencyData,
              a.waveformData,
              ctx.sampleRate,
              node.fftSize,
              s.sensitivity,
              s.kickSensitivity ?? 1,
              s.kickFrequencyHz ?? 60,
              s.kickBandHalfWidthHz ?? 25,
              s.snareSensitivity ?? 1,
              s.snareFrequencyHz ?? 220,
              s.snareBandHalfWidthHz ?? 100,
              s.projectBpm ?? 0,
              a.state.currentTime,
              a.floatWaveformData,
            )
          }
          setCurrentFrame({
            frequencyData: a.frequencyData,
            waveformData: a.waveformData,
            bands: { ...a.smoothedBands },
            reactive: { ...ar.smoothed },
            time: a.state.currentTime,
          })
        }
        rafIdRef.current = requestAnimationFrame(animationLoop)
      }

      rafIdRef.current = requestAnimationFrame(animationLoop)

      const init = async () => {
        if (audioUrl) {
          try {
            await loadAudioUrl(audioUrl)
            if (autoplay) {
              try {
                await analyzerRef.current.play()
              } catch {
                bindGesturePlay()
              }
            }
          } catch (err) {
            console.error('[visualizer] Failed to load default track:', err)
          }
        }
        onReady?.()
      }

      void init()

      return () => {
        cancelAnimationFrame(rafIdRef.current)
        analyzerRef.current.dispose()
      }
      // Mount-only: attach audio element, RAF loop, and initial track load.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
      const onFullscreenKey = (e: KeyboardEvent) => {
        if (e.key !== 'f' && e.key !== 'F') return
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
        e.preventDefault()
        void toggleFullscreen()
      }
      window.addEventListener('keydown', onFullscreenKey)
      return () => window.removeEventListener('keydown', onFullscreenKey)
    }, [toggleFullscreen])

    const api: VisualizerAPI = useMemo(
      () => ({
        play: () => analyzer.play(),
        pause: () => analyzer.pause(),
        restart: () => analyzer.restart(),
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
        toggleFullscreen,
        exportFullVideo,
        stopExport: stopExportEarly,
        getState: () => ({
          preset,
          settings: cloneVisualizerSettings(settings),
        }),
      }),
      [
        analyzer,
        exportFullVideo,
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
      ],
    )

    useImperativeHandle(
      ref,
      () => ({
        ...api,
        loadFile: onFileSelect,
        applyProject,
        getAudioBlob: () => analyzer.getAudioBlob(),
        getBands: () => ({ ...analyzer.smoothedBands }),
        getReactive: () => ({ ...audioReactive.reactive }),
        getFrequencyFrame: () => {
          const ctx = analyzer.audioContext
          const node = analyzer.analyser
          if (!ctx || !node) return null
          return {
            data: analyzer.frequencyData,
            sampleRate: ctx.sampleRate,
            fftSize: node.fftSize,
            isActive: analyzer.state.isReady,
          }
        },
        captureFrame: () => webglRef.current?.captureFrame() ?? Promise.resolve(null),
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
        get isExporting() {
          return isExporting
        },
        get isReady() {
          return analyzer.state.isReady
        },
        state: analyzer.state,
        get fileName() {
          return fileName
        },
        seek: seekWithReset,
        get playbackVolume() {
          return analyzer.playbackVolume
        },
        get playbackMuted() {
          return analyzer.playbackMuted
        },
        setPlaybackVolume: (v: number) => analyzer.setPlaybackVolume(v),
        togglePlaybackMute: () => analyzer.togglePlaybackMute(),
      }),
      [
        analyzer,
        api,
        applyProject,
        audioReactive,
        exportError,
        exportProgress,
        exportStatus,
        fileName,
        isExporting,
        onFileSelect,
        seekWithReset,
        stopExportEarly,
      ],
    )

    const rootClassName = [
      'music-visualizer flex flex-col h-full min-h-0 w-full',
      className,
      embedMode ? 'embed-root' : '',
      embedMode && settings.embedDisplayMode === 'minimal' ? `minimal-embed ${styles.minimalEmbed}` : '',
      transparentEmbed ? 'bg-transparent' : '',
    ]
      .filter(Boolean)
      .join(' ')

    const previewClassName = [
      'preview-stage flex-1 min-h-0 min-w-0 w-full relative overflow-hidden',
      styles.previewStageFullscreen,
      isFullscreen ? `preview-stage--fs-active ${styles.previewStageFsActive}` : '',
    ]
      .filter(Boolean)
      .join(' ')

    return (
      <div className={rootClassName}>
        <audio ref={audioElRef} className="hidden" preload="auto" />

        <div ref={previewRef} className={previewClassName}>
          <div className="preview-stage-toolbar absolute top-3 right-3 z-30 flex items-center gap-2">
            {isSupported && (
              <PreviewFullscreenButton
                isFullscreen={isFullscreen}
                onToggle={() => void toggleFullscreen()}
              />
            )}
          </div>

          {useWebGL ? (
            <VisualizerWebGL
              ref={webglRef}
              preset={cinematicPreset}
              settings={settings}
              audio={currentFrame?.reactive ?? emptyReactive}
              frequencyData={currentFrame?.frequencyData ?? null}
              sampleRate={spectrumMeta.sampleRate}
              fftSize={spectrumMeta.fftSize}
              isPlaying={analyzer.state.isPlaying}
              transparent={transparentEmbed}
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <VisualizerCanvas
              ref={canvasRef}
              preset={legacyPreset}
              settings={settings}
              frame={currentFrame}
              isPlaying={analyzer.state.isPlaying}
              albumImageUrl={albumArtUrl}
              className="absolute inset-0 h-full w-full"
            />
          )}

          {canvasIsBlank && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <p className="text-gray-500 text-sm bg-black/70 px-4 py-2 rounded-lg border border-white/10 backdrop-blur">
                Add an image or text layer in the Layers panel
              </p>
            </div>
          )}

          {isFullscreen && (
            <div className="preview-fs-bar absolute bottom-0 inset-x-0 z-30 flex items-center justify-center gap-3 px-4 py-4 bg-gradient-to-t from-black/90 to-transparent">
              <button
                type="button"
                className="btn-primary px-5"
                disabled={!analyzer.state.isReady}
                onClick={() =>
                  analyzer.state.isPlaying ? analyzer.pause() : void analyzer.play()
                }
              >
                {analyzer.state.isPlaying ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="btn-ghost" onClick={() => void toggleFullscreen()}>
                Exit fullscreen
              </button>
            </div>
          )}
        </div>

        {showControls && !embedMode && !isFullscreen && (
          children ?? (
            <div className="shrink-0">
              <AudioPlayer
                isPlaying={analyzer.state.isPlaying}
                isReady={analyzer.state.isReady}
                currentTime={analyzer.state.currentTime}
                duration={analyzer.state.duration}
                progress={analyzer.state.progress}
                fileName={fileName}
                volume={analyzer.playbackVolume}
                muted={analyzer.playbackMuted}
                onPlay={() => void analyzer.play()}
                onPause={() => analyzer.pause()}
                onRestart={() => analyzer.restart()}
                onSeek={seekWithReset}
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

export default MusicVisualizer
