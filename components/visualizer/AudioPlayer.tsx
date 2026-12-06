'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Music, Pause, Play, Repeat, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

interface AudioPlayerProps {
  className?: string
  variant?: 'default' | 'studio'
  isPlaying: boolean
  isReady: boolean
  currentTime: number
  duration: number
  progress: number
  fileName?: string
  volume?: number
  muted?: boolean
  loopEnabled?: boolean
  onPlay: () => void
  onPause: () => void
  onToggleLoop: () => void
  onSeek: (ratio: number) => void
  onSeekStart?: () => void
  onSeekEnd?: () => void
  onVolumeChange: (value: number) => void
  onToggleMute: () => void
  hasAudio?: boolean
  showUploadPrompt?: boolean
  onUploadAudio?: () => void
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

interface SeekScrubSliderProps {
  className?: string
  isReady: boolean
  progress: number
  onSeek: (ratio: number) => void
  onSeekStart?: () => void
  onSeekEnd?: () => void
}

function SeekScrubSlider({
  className,
  isReady,
  progress,
  onSeek,
  onSeekStart,
  onSeekEnd,
}: SeekScrubSliderProps) {
  const [dragProgress, setDragProgress] = useState<number | null>(null)
  const isDraggingRef = useRef(false)
  const sliderValue = dragProgress ?? progress * 100

  useEffect(() => {
    if (dragProgress === null || isDraggingRef.current) return
    if (Math.abs(progress * 100 - dragProgress) < 0.15) {
      setDragProgress(null)
    }
  }, [progress, dragProgress])

  const handleSeekChange = useCallback(
    (values: number[]) => {
      const value = values[0] ?? 0
      if (!isDraggingRef.current) {
        isDraggingRef.current = true
        onSeekStart?.()
      }
      setDragProgress(value)
      onSeek(value / 100)
    },
    [onSeek, onSeekStart],
  )

  const handleSeekCommit = useCallback(
    (values: number[]) => {
      const value = values[0] ?? dragProgress ?? progress * 100
      setDragProgress(value)
      onSeek(value / 100)
      isDraggingRef.current = false
      onSeekEnd?.()
    },
    [onSeek, onSeekEnd, dragProgress, progress],
  )

  return (
    <Slider
      className={className}
      min={0}
      max={100}
      step={0.1}
      value={[sliderValue]}
      disabled={!isReady}
      onValueChange={handleSeekChange}
      onValueCommit={handleSeekCommit}
    />
  )
}

function loopToggleButtonClass(loopEnabled: boolean, variant: 'studio' | 'default') {
  if (!loopEnabled) return undefined
  return variant === 'studio' ? 'audio-player__loop--on' : 'audio-player__loop--on-default'
}

interface VolumeExpandControlProps {
  variant: 'studio' | 'default'
  isReady: boolean
  muted: boolean
  displayVolume: number
  volumeOpen: boolean
  setVolumeOpen: React.Dispatch<React.SetStateAction<boolean>>
  volumeRootRef: React.RefObject<HTMLDivElement | null>
  onVolumeSliderChange: (values: number[]) => void
  onToggleMute: () => void
}

function VolumeExpandControl({
  variant,
  isReady,
  muted,
  displayVolume,
  volumeOpen,
  setVolumeOpen,
  volumeRootRef,
  onVolumeSliderChange,
  onToggleMute,
}: VolumeExpandControlProps) {
  const [dragVolume, setDragVolume] = useState<number | null>(null)
  // Desktop (fine pointer + hover): click mutes. Touch/coarse: tap toggles the rail.
  const [canHoverMute, setCanHoverMute] = useState(true)
  const scrubbingRef = useRef(false)
  const hoverRef = useRef(false)
  const sliderVolume = dragVolume ?? displayVolume

  useEffect(() => {
    const media = window.matchMedia('(hover: hover) and (pointer: fine)')
    const sync = () => setCanHoverMute(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    setDragVolume(null)
  }, [muted])

  useEffect(() => {
    if (dragVolume === null) return
    if (Math.abs(displayVolume - dragVolume) < 0.05) {
      setDragVolume(null)
    }
  }, [displayVolume, dragVolume])

  const closeIfIdle = useCallback(() => {
    if (scrubbingRef.current || hoverRef.current) return
    setVolumeOpen(false)
  }, [setVolumeOpen])

  const handleVolumeChange = useCallback(
    (values: number[]) => {
      const value = values[0] ?? 0
      setDragVolume(value)
      onVolumeSliderChange(values)
    },
    [onVolumeSliderChange],
  )

  const endScrub = useCallback(() => {
    if (!scrubbingRef.current) return
    scrubbingRef.current = false
    closeIfIdle()
  }, [closeIfIdle])

  useEffect(() => {
    if (!volumeOpen) return
    window.addEventListener('pointerup', endScrub)
    window.addEventListener('pointercancel', endScrub)
    return () => {
      window.removeEventListener('pointerup', endScrub)
      window.removeEventListener('pointercancel', endScrub)
    }
  }, [volumeOpen, endScrub])

  const iconLabel = canHoverMute
    ? muted
      ? 'Unmute'
      : 'Mute'
    : volumeOpen
      ? 'Close volume'
      : 'Volume'

  return (
    <div
      ref={volumeRootRef}
      className={cn('audio-player__volume', volumeOpen && 'audio-player__volume--open')}
      onMouseEnter={() => {
        if (!isReady || !canHoverMute) return
        hoverRef.current = true
        setVolumeOpen(true)
      }}
      onMouseLeave={() => {
        if (!canHoverMute) return
        hoverRef.current = false
        closeIfIdle()
      }}
    >
      <button
        type="button"
        disabled={!isReady}
        aria-expanded={volumeOpen}
        aria-pressed={canHoverMute ? muted : undefined}
        aria-label={iconLabel}
        title={iconLabel}
        className={cn(
          appBtn('audio-volume-toggle'),
          'audio-player__volume-btn',
          volumeOpen && 'audio-player__volume-btn--open',
        )}
        onClick={(e) => {
          e.stopPropagation()
          if (!isReady) return
          if (canHoverMute) {
            onToggleMute()
            return
          }
          setVolumeOpen((open) => !open)
        }}
      >
        <span
          className={cn(
            'audio-player__volume-icon',
            variant === 'default' && 'audio-player__volume-icon--lg',
          )}
        >
          {muted || displayVolume < 0.5 ? <VolumeX /> : <Volume2 />}
        </span>

        <div
          className={cn(
            'audio-player__volume-slider',
            volumeOpen && 'audio-player__volume-slider--open',
          )}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={() => {
            scrubbingRef.current = true
            setVolumeOpen(true)
          }}
        >
          <Slider
            variant="filled"
            orientation="vertical"
            className="h-24"
            min={0}
            max={100}
            step={0.1}
            value={[sliderVolume]}
            disabled={!isReady}
            aria-label="Volume"
            onValueChange={handleVolumeChange}
          />
        </div>
      </button>
    </div>
  )
}

export function AudioPlayer({
  className,
  variant = 'default',
  isPlaying,
  isReady,
  currentTime,
  duration,
  progress,
  fileName,
  volume = 1,
  muted = false,
  loopEnabled = false,
  onPlay,
  onPause,
  onToggleLoop,
  onSeek,
  onSeekStart,
  onSeekEnd,
  onVolumeChange,
  onToggleMute,
  hasAudio = true,
  showUploadPrompt = false,
  onUploadAudio,
}: AudioPlayerProps) {
  const [volumeOpen, setVolumeOpen] = useState(false)
  const volumeRootRef = useRef<HTMLDivElement | null>(null)

  const displayVolume = muted ? 0 : volume * 100

  const onVolumeSliderChange = useCallback(
    (values: number[]) => {
      const value = values[0] ?? 0
      onVolumeChange(value / 100)
    },
    [onVolumeChange],
  )

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const root = volumeRootRef.current
      if (!root || root.contains(e.target as Node)) return
      setVolumeOpen(false)
    }
    document.addEventListener('click', onDocClick)
    return () => document.removeEventListener('click', onDocClick)
  }, [])

  if (variant === 'studio') {
    const controlsDisabled = !hasAudio || !isReady

    return (
      <div className={cn('audio-player', className)}>
        <div className="audio-player__row">
          <Button
            type="button"
            variant="onDark"
            size="icon"
            appButton="audio-play-pause"
            disabled={controlsDisabled}
            className="audio-player__play"
            title={isPlaying ? 'Pause' : 'Play'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={isPlaying ? onPause : onPlay}
          >
            {isPlaying ? <Pause /> : <Play />}
          </Button>

          {hasAudio ? (
            <>
              <SeekScrubSlider
                className="audio-player__seek"
                isReady={isReady}
                progress={progress}
                onSeek={onSeek}
                onSeekStart={onSeekStart}
                onSeekEnd={onSeekEnd}
              />
              {showUploadPrompt ? (
                <Button
                  type="button"
                  variant="cta"
                  size="sm"
                  appButton="audio-upload-open-tab"
                  className="shrink-0"
                  onClick={onUploadAudio}
                >
                  <Music className="icon-xs" aria-hidden />
                  Upload audio
                </Button>
              ) : null}
            </>
          ) : (
            <div className="audio-player__empty" role="status">
              <p>Upload an audio track to start the visualizer</p>
              <Button
                type="button"
                variant="cta"
                size="sm"
                appButton="audio-upload-open-tab"
                className="shrink-0"
                onClick={onUploadAudio}
              >
                <Music className="icon-xs" aria-hidden />
                Upload audio
              </Button>
            </div>
          )}

          <span className="audio-player__time">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            appButton="audio-loop-toggle"
            disabled={controlsDisabled}
            title={loopEnabled ? 'Disable loop' : 'Enable loop'}
            aria-pressed={loopEnabled}
            aria-label={loopEnabled ? 'Loop enabled' : 'Loop disabled'}
            className={cn('text-foreground', loopToggleButtonClass(loopEnabled, 'studio'))}
            onClick={onToggleLoop}
          >
            <Repeat className="icon-sm" />
          </Button>

          <VolumeExpandControl
            variant="studio"
            isReady={hasAudio && isReady}
            muted={muted}
            displayVolume={displayVolume}
            volumeOpen={volumeOpen}
            setVolumeOpen={setVolumeOpen}
            volumeRootRef={volumeRootRef}
            onVolumeSliderChange={onVolumeSliderChange}
            onToggleMute={onToggleMute}
          />
        </div>
      </div>
    )
  }

  return (
    <Card className={cn('audio-player--card', className)}>
      <div className="audio-player__card-row">
        {fileName ? (
          <p className="studio-section-label audio-player__filename" title={fileName}>
            {fileName}
          </p>
        ) : null}
        <SeekScrubSlider
          className="audio-player__seek"
          isReady={isReady}
          progress={progress}
          onSeek={onSeek}
          onSeekStart={onSeekStart}
          onSeekEnd={onSeekEnd}
        />
      </div>

      <div className="audio-player__card-controls">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          appButton="audio-loop-toggle"
          disabled={!isReady}
          title={loopEnabled ? 'Disable loop' : 'Enable loop'}
          aria-pressed={loopEnabled}
          aria-label={loopEnabled ? 'Loop enabled' : 'Loop disabled'}
          className={loopToggleButtonClass(loopEnabled, 'default')}
          onClick={onToggleLoop}
        >
          <Repeat className="icon-md" />
        </Button>

        <Button
          type="button"
          appButton="audio-play-pause"
          className="audio-player__play-label"
          disabled={!isReady}
          onClick={isPlaying ? onPause : onPlay}
        >
          {isPlaying ? <Pause className="icon-sm shrink-0" /> : <Play className="icon-sm shrink-0" />}
          <span>{isPlaying ? 'Pause' : 'Play'}</span>
        </Button>

        <VolumeExpandControl
          variant="default"
          isReady={isReady}
          muted={muted}
          displayVolume={displayVolume}
          volumeOpen={volumeOpen}
          setVolumeOpen={setVolumeOpen}
          volumeRootRef={volumeRootRef}
          onVolumeSliderChange={onVolumeSliderChange}
          onToggleMute={onToggleMute}
        />
      </div>
    </Card>
  )
}
