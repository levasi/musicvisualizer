'use client'

import type { RefObject } from 'react'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { AudioPlayer } from '@/components/visualizer/AudioPlayer'
import { AudioFrequencyGraph } from '@/components/visualizer/AudioFrequencyGraph'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'

interface EditorPlaybackChromeProps {
  visualizerRef: RefObject<MusicVisualizerHandle | null>
  frequencyBands: SpectrumFrequencyBand[]
  spectrumBandHalfWidthLog: number
  spectrumVisible?: boolean
  onFrequencyBandsChange: (bands: SpectrumFrequencyBand[]) => void
  onSpectrumBandHalfWidthLogChange: (value: number) => void
  getFrame: () => {
    data: Uint8Array
    sampleRate: number
    fftSize: number
    isActive: boolean
  } | null
}

export function EditorPlaybackChrome({
  visualizerRef,
  frequencyBands,
  spectrumBandHalfWidthLog,
  spectrumVisible = true,
  onFrequencyBandsChange,
  onSpectrumBandHalfWidthLogChange,
  getFrame,
}: EditorPlaybackChromeProps) {
  const live = useVisualizerPoll(visualizerRef)
  if (!live) return null

  return (
    <div
      data-editor-chrome
      className="studio-chrome-scroll shrink-0 flex w-full flex-col max-h-[min(34vh,360px)] overflow-y-auto"
    >
      <AudioPlayer
        variant="studio"
        isPlaying={live.state.isPlaying}
        isReady={live.state.isReady}
        currentTime={live.state.currentTime}
        duration={live.state.duration}
        progress={live.state.progress}
        fileName={live.fileName}
        volume={live.playbackVolume}
        muted={live.playbackMuted}
        onPlay={() => void visualizerRef.current?.play?.()
        }
        onPause={() => visualizerRef.current?.pause?.()}
        onRestart={() => visualizerRef.current?.restart?.()}
        onSeek={(ratio) => visualizerRef.current?.seek?.(ratio)}
        onVolumeChange={(value) => visualizerRef.current?.setPlaybackVolume?.(value)}
        onToggleMute={() => visualizerRef.current?.togglePlaybackMute?.()}
      />

      {spectrumVisible ? (
        <AudioFrequencyGraph
          theme="dark"
          getFrame={getFrame}
          frequencyBands={frequencyBands}
          onFrequencyBandsChange={onFrequencyBandsChange}
          spectrumBandHalfWidthLog={spectrumBandHalfWidthLog}
          onSpectrumBandHalfWidthLogChange={onSpectrumBandHalfWidthLogChange}
        />
      ) : null}
    </div>
  )
}
