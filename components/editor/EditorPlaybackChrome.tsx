'use client'

import { useEffect, useRef, type RefObject } from 'react'
import dynamic from 'next/dynamic'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { AudioPlayer } from '@/components/visualizer/AudioPlayer'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'
import { useTheme } from '@/lib/providers/theme-provider'

const PLAYBACK_HEIGHT_VAR = '--editor-playback-height'

const AudioFrequencyGraph = dynamic(
  () =>
    import('@/components/visualizer/AudioFrequencyGraph/AudioFrequencyGraph').then(
      (m) => m.AudioFrequencyGraph,
    ),
  { ssr: false },
)

interface EditorPlaybackChromeProps {
  visualizerRef: RefObject<MusicVisualizerHandle | null>
  frequencyBands: SpectrumFrequencyBand[]
  selectedBandId: string | null
  onSelectedBandIdChange: (id: string | null) => void
  onBandOpen: (id: string) => void
  spectrumVisible?: boolean
  hasAudio?: boolean
  isDefaultAudio?: boolean
  onOpenAudioTab?: () => void
  onFrequencyBandsChange: (bands: SpectrumFrequencyBand[]) => void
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
  selectedBandId,
  onSelectedBandIdChange,
  onBandOpen,
  spectrumVisible = true,
  hasAudio = true,
  isDefaultAudio = false,
  onOpenAudioTab,
  onFrequencyBandsChange,
  getFrame,
}: EditorPlaybackChromeProps) {
  const live = useVisualizerPoll(visualizerRef)
  const { appearance } = useTheme()
  const rootRef = useRef<HTMLDivElement | null>(null)

  // Keep a CSS var in sync so mobile layout can pad around the fixed player.
  useEffect(() => {
    const node = rootRef.current
    if (!node) return

    const shell = node.closest('.studio-shell') as HTMLElement | null
    const target = shell ?? document.documentElement

    const publish = () => {
      target.style.setProperty(PLAYBACK_HEIGHT_VAR, `${node.offsetHeight}px`)
    }

    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(node)
    return () => {
      observer.disconnect()
      target.style.removeProperty(PLAYBACK_HEIGHT_VAR)
    }
  }, [live, spectrumVisible])

  if (!live) return null

  return (
    <div
      ref={rootRef}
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
        <div className="editor-playback-spectrum studio-chrome-scroll">
          <AudioFrequencyGraph
            theme={appearance}
            getFrame={getFrame}
            frequencyBands={frequencyBands}
            onFrequencyBandsChange={onFrequencyBandsChange}
            selectedBandId={selectedBandId}
            onSelectedBandIdChange={onSelectedBandIdChange}
            onBandOpen={onBandOpen}
          />
        </div>
      ) : null}
    </div>
  )
}
