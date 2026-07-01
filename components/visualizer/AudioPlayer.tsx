'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Pause,
  Play,
  Repeat,
  Settings2,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'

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
  onPlay: () => void
  onPause: () => void
  onRestart: () => void
  onSeek: (ratio: number) => void
  onVolumeChange: (value: number) => void
  onToggleMute: () => void
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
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
  onPlay,
  onPause,
  onRestart,
  onSeek,
  onVolumeChange,
  onToggleMute,
}: AudioPlayerProps) {
  const [volumeOpen, setVolumeOpen] = useState(false)
  const volumeRootRef = useRef<HTMLDivElement | null>(null)

  const displayVolume = useMemo(() => {
    if (muted) return 0
    return Math.round(volume * 100)
  }, [muted, volume])

  const onSeekChange = useCallback(
    (values: number[]) => {
      const value = values[0] ?? 0
      onSeek(value / 100)
    },
    [onSeek],
  )

  const onVolumeSliderChange = useCallback(
    (values: number[]) => {
      const value = values[0] ?? 0
      onVolumeChange(value / 100)
    },
    [onVolumeChange],
  )

  const seekBy = useCallback(
    (deltaSec: number) => {
      if (!duration) return
      const next = Math.max(0, Math.min(duration, currentTime + deltaSec))
      onSeek(next / duration)
    },
    [currentTime, duration, onSeek],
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
    return (
      <div
        className={cn(
          'shrink-0 rounded-xl border border-white/[0.08] bg-[#121218]/90 px-4 py-3 backdrop-blur-sm',
          className,
        )}
      >
        <div className="flex items-center gap-3 min-w-0 mb-3">
          {fileName ? (
            <p
              className="text-[11px] font-semibold uppercase tracking-wider text-white/55 truncate shrink-0 max-w-[28%]"
              title={fileName}
            >
              {fileName}
            </p>
          ) : null}
          <Slider
            className="flex-1 min-w-0 [&_[data-slot=slider-track]]:h-1 [&_[data-slot=slider-track]]:bg-white/10 [&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-thumb]]:size-3 [&_[data-slot=slider-thumb]]:border-primary/80"
            min={0}
            max={100}
            step={1}
            value={[progress * 100]}
            disabled={!isReady}
            onValueChange={onSeekChange}
          />
          <span className="text-[11px] tabular-nums text-white/45 shrink-0">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center justify-center gap-1 flex-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              appButton="audio-restart"
              className="text-white/50 hover:text-white hover:bg-white/5"
              disabled={!isReady}
              title="Restart"
              onClick={onRestart}
            >
              <Repeat className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              appButton="audio-skip-back"
              className="text-white/50 hover:text-white hover:bg-white/5"
              disabled={!isReady}
              title="Skip back 5s"
              onClick={() => seekBy(-5)}
            >
              <SkipBack className="size-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              appButton="audio-play-pause"
              className="size-11 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/30 border-0"
              disabled={!isReady}
              onClick={isPlaying ? onPause : onPlay}
            >
              {isPlaying ? <Pause className="size-5" /> : <Play className="size-5 ml-0.5" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              appButton="audio-skip-forward"
              className="text-white/50 hover:text-white hover:bg-white/5"
              disabled={!isReady}
              title="Skip forward 5s"
              onClick={() => seekBy(5)}
            >
              <SkipForward className="size-4" />
            </Button>
          </div>

          <div ref={volumeRootRef} className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              appButton="audio-mute-toggle"
              className="text-white/50 hover:text-white hover:bg-white/5"
              disabled={!isReady}
              onClick={onToggleMute}
            >
              {muted || displayVolume === 0 ? (
                <VolumeX className="size-4" />
              ) : (
                <Volume2 className="size-4" />
              )}
            </Button>
            <Slider
              className="w-20 hidden sm:flex [&_[data-slot=slider-track]]:h-1 [&_[data-slot=slider-track]]:bg-white/10 [&_[data-slot=slider-range]]:bg-primary/80"
              min={0}
              max={100}
              step={1}
              value={[displayVolume]}
              disabled={!isReady}
              aria-label="Volume"
              onValueChange={onVolumeSliderChange}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              appButton="audio-settings"
              className="text-white/40 hover:text-white hover:bg-white/5"
              disabled
              title="Settings"
            >
              <Settings2 className="size-4" />
            </Button>
          </div>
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
        <Slider
          className="flex-1 min-w-0"
          min={0}
          max={100}
          step={1}
          value={[progress * 100]}
          disabled={!isReady}
          onValueChange={onSeekChange}
        />
      </div>

      <div className="flex items-center justify-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          appButton="audio-restart"
          disabled={!isReady}
          title="Restart"
          onClick={onRestart}
        >
          <Repeat className="size-5" />
        </Button>

        <Button
          type="button"
          appButton="audio-play-pause"
          className="flex items-center gap-2 px-6"
          disabled={!isReady}
          onClick={isPlaying ? onPause : onPlay}
        >
          {isPlaying ? <Pause className="size-5" /> : <Play className="size-5" />}
          {isPlaying ? 'Pause' : 'Play'}
        </Button>

        <div
          ref={volumeRootRef}
          className="relative shrink-0"
          onMouseEnter={() => isReady && setVolumeOpen(true)}
          onMouseLeave={() => setVolumeOpen(false)}
        >
          <div
            className={cn(
              'volume-popover absolute bottom-[calc(100%-2px)] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 px-2.5 py-2.5 rounded-lg border bg-popover shadow-xl transition-all duration-150',
              volumeOpen
                ? 'opacity-100 visible pointer-events-auto translate-y-0'
                : 'opacity-0 invisible pointer-events-none translate-y-1',
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              appButton="audio-mute-toggle"
              title={muted ? 'Unmute' : 'Mute'}
              onClick={(e) => {
                e.stopPropagation()
                onToggleMute()
              }}
            >
              {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
            </Button>
            <Slider
              orientation="vertical"
              className="h-24"
              min={0}
              max={100}
              step={1}
              value={[displayVolume]}
              disabled={!isReady}
              aria-label="Volume"
              onValueChange={onVolumeSliderChange}
            />
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            appButton="audio-volume-toggle"
            disabled={!isReady}
            onClick={(e) => {
              e.stopPropagation()
              if (isReady) setVolumeOpen((o) => !o)
            }}
          >
            {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </Button>
        </div>
      </div>
    </Card>
  )
}
