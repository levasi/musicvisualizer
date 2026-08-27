'use client'

import type { RefObject } from 'react'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { AudioPlayer } from '@/components/visualizer/AudioPlayer'
import { AudioFrequencyGraph } from '@/components/visualizer/AudioFrequencyGraph'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'
import { useTheme } from '@/lib/providers/theme-provider'

interface EditorPlaybackChromeProps {
  visualizerRef: RefObject<MusicVisualizerHandle | null>
  frequencyBands: SpectrumFrequencyBand[]
  spectrumBandHalfWidthLog: number
  spectrumVisible?: boolean
  hasAudio?: boolean
  isDefaultAudio?: boolean
  onOpenAudioTab?: () => void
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
  hasAudio = true,
  isDefaultAudio = false,
  onOpenAudioTab,
  onFrequencyBandsChange,
  onSpectrumBandHalfWidthLogChange,
  getFrame,
}: EditorPlaybackChromeProps) {
  const live = useVisualizerPoll(visualizerRef)
  const { appearance } = useTheme()
  if (!live) return null

  return (
    <div
      data-editor-chrome
      data-tour="playback"
      className="relative z-40 shrink-0 flex w-full flex-col max-h-[min(34vh,360px)]"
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
        loopEnabled={live.playbackLoop}
        onPlay={() => void visualizerRef.current?.play?.()
        }
        onPause={() => visualizerRef.current?.pause?.()}
        onToggleLoop={() => visualizerRef.current?.togglePlaybackLoop?.()}
        onSeek={(ratio) => visualizerRef.current?.seek?.(ratio)}
        onSeekStart={() => visualizerRef.current?.beginScrub?.()}
        onSeekEnd={() => visualizerRef.current?.endScrub?.()}
        onVolumeChange={(value) => visualizerRef.current?.setPlaybackVolume?.(value)}
        onToggleMute={() => visualizerRef.current?.togglePlaybackMute?.()}
        hasAudio={hasAudio}
        showUploadPrompt={isDefaultAudio}
        onUploadAudio={onOpenAudioTab}
      />

      {spectrumVisible ? (
        <div className="studio-chrome-scroll min-h-0 flex-1 overflow-y-auto">
          <AudioFrequencyGraph
            theme={appearance}
            getFrame={getFrame}
            frequencyBands={frequencyBands}
            onFrequencyBandsChange={onFrequencyBandsChange}
            spectrumBandHalfWidthLog={spectrumBandHalfWidthLog}
            onSpectrumBandHalfWidthLogChange={onSpectrumBandHalfWidthLogChange}
          />
        </div>
      ) : null}
    </div>
  )
}
