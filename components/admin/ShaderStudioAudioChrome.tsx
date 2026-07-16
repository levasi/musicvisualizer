'use client'

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { AudioPlayer } from '@/components/visualizer/AudioPlayer'
import { AudioFrequencyGraph } from '@/components/visualizer/AudioFrequencyGraph'
import type { ShaderPreviewAudioFrame } from '@/components/admin/ShaderPreviewCanvas'
import { useAudioAnalyzer } from '@/lib/hooks/useAudioAnalyzer'
import { useAudioReactive } from '@/lib/hooks/useAudioReactive'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { PRIMARY_DEFAULT_TRACK } from '@/utils/defaultTracks'
import { createEmptyReactive } from '@/utils/audioAnalysis'
import { DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG } from '@/utils/frequencySpectrum'
import { cn } from '@/lib/utils'

/** Shared audio analyzer + reactive sampling for the admin shader studio. */
export function useShaderStudioAudio() {
  const analyzer = useAudioAnalyzer({ smoothing: 0.75 })
  const audioReactive = useAudioReactive({
    smoothing: 0.75,
    essentiaEnabled: false,
  })
  const analyzerRef = useRef(analyzer)
  const reactiveRef = useRef(audioReactive)
  analyzerRef.current = analyzer
  reactiveRef.current = audioReactive

  const audioElRef = useRef<HTMLAudioElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [fileName, setFileName] = useState(PRIMARY_DEFAULT_TRACK.name)
  const [isDefaultAudio, setIsDefaultAudio] = useState(true)
  const [frequencyBands, setFrequencyBands] = useState<SpectrumFrequencyBand[]>([])
  const [spectrumBandHalfWidthLog, setSpectrumBandHalfWidthLog] = useState(
    DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG,
  )

  useEffect(() => {
    const el = audioElRef.current
    const a = analyzerRef.current
    if (!el) return
    a.attachAudioElement(el)
    let cancelled = false
    void a
      .loadFromUrl(PRIMARY_DEFAULT_TRACK.url, { cacheName: PRIMARY_DEFAULT_TRACK.name })
      .then(() => {
        if (cancelled) return
        setFileName(PRIMARY_DEFAULT_TRACK.name)
        setIsDefaultAudio(true)
      })
      .catch(() => {
        /* demo track missing in some envs */
      })
    return () => {
      cancelled = true
      a.dispose()
    }
  }, [])

  const getAudioFrame = useCallback((): ShaderPreviewAudioFrame => {
    const a = analyzerRef.current
    const ar = reactiveRef.current
    const el = audioElRef.current
    const liveTime = el && Number.isFinite(el.currentTime) ? el.currentTime : null

    if (a.state.isReady) {
      a.sampleFrame(1)
      const ctx = a.audioContext
      const node = a.analyser
      if (ctx && node) {
        ar.sample(
          a.frequencyData,
          a.waveformData,
          ctx.sampleRate,
          node.fftSize,
          1,
          1,
          60,
          25,
          1,
          220,
          100,
          0,
          liveTime ?? a.state.currentTime,
          a.floatWaveformData,
        )
      }
      return {
        audio: ar.smoothed,
        timeSec: liveTime,
        spectrum: ctx && node
          ? { data: a.frequencyData, sampleRate: ctx.sampleRate, fftSize: node.fftSize }
          : null,
      }
    }
    return { audio: createEmptyReactive(), timeSec: null, spectrum: null }
  }, [])

  const getFrequencyFrame = useCallback(() => {
    const a = analyzerRef.current
    const ctx = a.audioContext
    const node = a.analyser
    if (!ctx || !node || !a.state.isReady) return null
    a.sampleFrame(1)
    const el = audioElRef.current
    const isActive = a.state.isPlaying || !!(el && !el.paused && !el.ended)
    return {
      data: a.frequencyData,
      sampleRate: ctx.sampleRate,
      fftSize: node.fftSize,
      isActive,
    }
  }, [])

  const onUploadAudio = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const onFileSelected = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      await analyzerRef.current.loadFromFile(file)
      setFileName(file.name)
      setIsDefaultAudio(false)
    } catch {
      /* ignore load errors */
    }
  }, [])

  return {
    analyzer,
    analyzerRef,
    audioElRef,
    fileInputRef,
    fileName,
    isDefaultAudio,
    frequencyBands,
    setFrequencyBands,
    spectrumBandHalfWidthLog,
    setSpectrumBandHalfWidthLog,
    getAudioFrame,
    getFrequencyFrame,
    onUploadAudio,
    onFileSelected,
  }
}

type ShaderStudioAudio = ReturnType<typeof useShaderStudioAudio>

interface ShaderStudioAudioChromeProps {
  audio: ShaderStudioAudio
  className?: string
}

/** Full-width editor-style audio player + frequency spectrum. */
export function ShaderStudioAudioChrome({ audio, className }: ShaderStudioAudioChromeProps) {
  const {
    analyzer,
    analyzerRef,
    audioElRef,
    fileInputRef,
    fileName,
    isDefaultAudio,
    frequencyBands,
    setFrequencyBands,
    spectrumBandHalfWidthLog,
    setSpectrumBandHalfWidthLog,
    getFrequencyFrame,
    onUploadAudio,
    onFileSelected,
  } = audio

  return (
    <div
      data-editor-chrome
      className={cn(
        'relative z-10 flex w-full shrink-0 flex-col max-h-[min(34vh,360px)] overflow-hidden rounded border border-border bg-background/80',
        className,
      )}
    >
      <audio ref={audioElRef} playsInline preload="auto" className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={onFileSelected}
      />

      <AudioPlayer
        variant="studio"
        isPlaying={analyzer.state.isPlaying}
        isReady={analyzer.state.isReady}
        currentTime={analyzer.state.currentTime}
        duration={analyzer.state.duration}
        progress={analyzer.state.progress}
        fileName={fileName}
        volume={analyzer.playbackVolume}
        muted={analyzer.playbackMuted}
        loopEnabled={analyzer.loopEnabled}
        onPlay={() => void analyzerRef.current.play()}
        onPause={() => analyzerRef.current.pause()}
        onToggleLoop={() => analyzerRef.current.toggleLoop()}
        onSeek={(ratio) => analyzerRef.current.seek(ratio)}
        onSeekStart={() => analyzerRef.current.beginScrub()}
        onSeekEnd={() => analyzerRef.current.endScrub()}
        onVolumeChange={(value) => analyzerRef.current.setPlaybackVolume(value)}
        onToggleMute={() => analyzerRef.current.togglePlaybackMute()}
        hasAudio={analyzer.state.isReady}
        showUploadPrompt={isDefaultAudio}
        onUploadAudio={onUploadAudio}
      />

      <div className="studio-chrome-scroll min-h-0 flex-1 overflow-y-auto">
        <AudioFrequencyGraph
          theme="dark"
          getFrame={getFrequencyFrame}
          frequencyBands={frequencyBands}
          onFrequencyBandsChange={setFrequencyBands}
          spectrumBandHalfWidthLog={spectrumBandHalfWidthLog}
          onSpectrumBandHalfWidthLogChange={setSpectrumBandHalfWidthLog}
        />
      </div>
    </div>
  )
}
