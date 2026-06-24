'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

interface AudioPlayerProps {
  className?: string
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

export function AudioPlayer({
  className,
  isPlaying,
  isReady,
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

  const onSeekInput = useCallback(
    (e: React.FormEvent<HTMLInputElement>) => {
      const value = parseFloat(e.currentTarget.value)
      onSeek(value / 100)
    },
    [onSeek],
  )

  const onVolumeInput = useCallback(
    (e: React.FormEvent<HTMLInputElement>) => {
      const value = parseInt(e.currentTarget.value, 10)
      onVolumeChange(value / 100)
    },
    [onVolumeChange],
  )

  const onMuteClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      onToggleMute()
    },
    [onToggleMute],
  )

  const openVolume = useCallback(() => {
    if (!isReady) return
    setVolumeOpen(true)
  }, [isReady])

  const closeVolume = useCallback(() => {
    setVolumeOpen(false)
  }, [])

  const toggleVolumePanel = useCallback(() => {
    if (!isReady) return
    setVolumeOpen((open) => !open)
  }, [isReady])

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const root = volumeRootRef.current
      if (!root || root.contains(e.target as Node)) return
      closeVolume()
    }
    document.addEventListener('click', onDocClick)
    return () => document.removeEventListener('click', onDocClick)
  }, [closeVolume])

  const VolumeIcon = ({ className }: { className: string }) => {
    if (muted || displayVolume === 0) {
      return (
        <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
        </svg>
      )
    }
    if (displayVolume < 50) {
      return (
        <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z" />
        </svg>
      )
    }
    return (
      <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
      </svg>
    )
  }

  return (
    <div className={['panel px-4 py-3 flex flex-col gap-2 shrink-0 border-white/10', className].filter(Boolean).join(' ')}>
      {fileName && (
        <p
          className="text-[10px] uppercase tracking-wider text-gray-500 truncate"
          title={fileName}
        >
          {fileName}
        </p>
      )}
      <input
        type="range"
        min={0}
        max={100}
        value={progress * 100}
        className="slider-track w-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:cursor-pointer"
        disabled={!isReady}
        onInput={onSeekInput}
      />

      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          className="btn-ghost"
          disabled={!isReady}
          title="Restart"
          onClick={onRestart}
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z" />
          </svg>
        </button>

        <button
          type="button"
          className="btn-primary flex items-center gap-2 px-6"
          disabled={!isReady}
          onClick={isPlaying ? onPause : onPlay}
        >
          {!isPlaying ? (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
          )}
          {isPlaying ? 'Pause' : 'Play'}
        </button>

        <div
          ref={volumeRootRef}
          className="relative shrink-0"
          onMouseEnter={openVolume}
          onMouseLeave={closeVolume}
        >
          <div
            className={[
              'volume-popover absolute bottom-[calc(100%-2px)] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 px-2.5 py-2.5 rounded-lg border border-white/10 bg-[#0c0c10] shadow-xl transition-all duration-150',
              volumeOpen
                ? 'opacity-100 visible pointer-events-auto translate-y-0'
                : 'opacity-0 invisible pointer-events-none translate-y-1',
            ].join(' ')}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="p-1 rounded text-gray-400 hover:text-white hover:bg-white/5"
              title={muted ? 'Unmute' : 'Mute'}
              aria-label={muted ? 'Unmute' : 'Mute'}
              onClick={onMuteClick}
            >
              <VolumeIcon className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={displayVolume}
              className="slider-track-vertical"
              disabled={!isReady}
              aria-label="Volume"
              onInput={onVolumeInput}
            />
          </div>

          <button
            type="button"
            className="btn-ghost p-2"
            disabled={!isReady}
            title={volumeOpen ? 'Volume' : 'Volume (hover or click)'}
            aria-expanded={volumeOpen}
            aria-haspopup="true"
            onClick={(e) => {
              e.stopPropagation()
              toggleVolumePanel()
            }}
          >
            <VolumeIcon className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  )
}
