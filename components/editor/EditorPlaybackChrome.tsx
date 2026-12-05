'use client'

import type { RefObject } from 'react'
import dynamic from 'next/dynamic'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { AudioPlayer } from '@/components/visualizer/AudioPlayer'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'
import { useTheme } from '@/lib/providers/theme-provider'

const AudioFrequencyGraph = dynamic(
  () =>
    import('@/components/visualizer/AudioFrequencyGraph').then(
      (m) => m.AudioFrequencyGraph,
    ),
  { ssr: false },
)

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
      className="editor-playback"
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
        <div className="editor-playback__spectrum studio-chrome-scroll">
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
