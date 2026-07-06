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

  if (variant === 'studio') {
    return cn(
      'bg-primary/25 text-primary shadow-sm',
      'ring-1 ring-inset ring-primary/50',
      'hover:bg-primary/30 hover:text-primary',
    )
  }

  return cn(
    'bg-primary/15 text-primary',
    'ring-1 ring-inset ring-primary/35',
    'hover:bg-primary/20 hover:text-primary',
  )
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
  const iconClass = variant === 'studio' ? 'size-4' : 'size-5'
  const [dragVolume, setDragVolume] = useState<number | null>(null)
  const sliderVolume = dragVolume ?? displayVolume

  useEffect(() => {
    setDragVolume(null)
  }, [muted])

  useEffect(() => {
    if (dragVolume === null) return
    if (Math.abs(displayVolume - dragVolume) < 0.05) {
      setDragVolume(null)
    }
  }, [displayVolume, dragVolume])

  const handleVolumeChange = useCallback(
    (values: number[]) => {
      const value = values[0] ?? 0
      setDragVolume(value)
      onVolumeSliderChange(values)
    },
    [onVolumeSliderChange],
  )

  return (
    <div
      ref={volumeRootRef}
      className="relative h-9 w-9 shrink-0"
      onMouseEnter={() => isReady && setVolumeOpen(true)}
      onMouseLeave={() => setVolumeOpen(false)}
    >
      <button
        type="button"
        disabled={!isReady}
        aria-expanded={volumeOpen}
        aria-pressed={muted}
        aria-label={muted ? 'Unmute' : 'Mute'}
        title={muted ? 'Unmute' : 'Mute'}
        className={cn(
          appBtn('audio-volume-toggle'),
          'absolute bottom-0 right-0 flex flex-col-reverse items-end justify-end overflow-hidden rounded-lg disabled:pointer-events-none disabled:opacity-50',
          volumeOpen
            ? 'z-50 gap-2 bg-popover pt-2.5 pb-0 shadow-xl ring-1 ring-border'
            : cn(
              'size-9',
              variant === 'studio'
                ? 'text-white/70 hover:bg-white/5 hover:text-white'
                : 'text-foreground hover:bg-muted',
            ),
        )}
        onClick={(e) => {
          e.stopPropagation()
          if (isReady) onToggleMute()
        }}
      >
        <span className="flex size-9 shrink-0 items-center justify-center">
          {muted || displayVolume < 0.5 ? (
            <VolumeX className={iconClass} />
          ) : (
            <Volume2 className={iconClass} />
          )}
        </span>

        <div
          className={cn(
            'flex w-full flex-col items-center gap-2 overflow-hidden',
            volumeOpen && 'transition-all duration-200 ease-out',
            volumeOpen
              ? 'max-h-40 opacity-100 pointer-events-auto'
              : 'max-h-0 opacity-0 pointer-events-none',
          )}
          onClick={(e) => e.stopPropagation()}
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
      <div
        className={cn(
          'shrink-0 overflow-visible px-4 py-3 backdrop-blur-sm border-t border-border',
          className,
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Button
            type="button"
            variant="onDark"
            size="icon"
            appButton="audio-play-pause"
            disabled={controlsDisabled}
            className="size-9 shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground shadow-sm shadow-primary/15"
            title={isPlaying ? 'Pause' : 'Play'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={isPlaying ? onPause : onPlay}
          >
            {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
          </Button>

          {hasAudio ? (
            <>
              <SeekScrubSlider
                className="flex-1 min-w-0"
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
                  <Music className="size-3.5" aria-hidden />
                  Upload audio
                </Button>
              ) : null}
            </>
          ) : (
            <div
              className="flex flex-1 min-w-0 items-center justify-center gap-3 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2"
              role="status"
            >
              <p className="text-xs text-amber-100/90">Upload an audio track to start the visualizer</p>
              <Button
                type="button"
                variant="cta"
                size="sm"
                appButton="audio-upload-open-tab"
                className="shrink-0"
                onClick={onUploadAudio}
              >
                <Music className="size-3.5" aria-hidden />
                Upload audio
              </Button>
            </div>
          )}

          <span className="text-[11px] tabular-nums text-white/45 shrink-0">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          <Button
            type="button"
            variant="onDark"
            size="icon"
            appButton="audio-loop-toggle"
            disabled={controlsDisabled}
            title={loopEnabled ? 'Disable loop' : 'Enable loop'}
            aria-pressed={loopEnabled}
            aria-label={loopEnabled ? 'Loop enabled' : 'Loop disabled'}
            className={loopToggleButtonClass(loopEnabled, 'studio')}
            onClick={onToggleLoop}
          >
            <Repeat className={cn('size-4', loopEnabled && 'drop-shadow-[0_0_6px_color-mix(in_oklch,var(--primary)_55%,transparent)]')} />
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
    <Card className={cn('gap-3 px-4 py-3 flex flex-col shrink-0 border-border', className)}>
      <div className="flex items-center gap-3 min-w-0">
        {fileName ? (
          <p
            className="text-[10px] uppercase tracking-wider text-muted-foreground truncate shrink-0 max-w-[32%] sm:max-w-[40%]"
            title={fileName}
          >
            {fileName}
          </p>
        ) : null}
        <SeekScrubSlider
          className="flex-1 min-w-0"
          isReady={isReady}
          progress={progress}
          onSeek={onSeek}
          onSeekStart={onSeekStart}
          onSeekEnd={onSeekEnd}
        />
      </div>

      <div className="flex items-center justify-center gap-2">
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
          <Repeat className="size-5" />
        </Button>

        <Button
          type="button"
          appButton="audio-play-pause"
          className="inline-flex h-8 min-w-[6rem] shrink-0 items-center justify-center gap-1.5 px-3 text-sm"
          disabled={!isReady}
          onClick={isPlaying ? onPause : onPlay}
        >
          {isPlaying ? <Pause className="size-4 shrink-0" /> : <Play className="size-4 shrink-0" />}
          <span className="min-w-[2.5rem] text-center">{isPlaying ? 'Pause' : 'Play'}</span>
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
