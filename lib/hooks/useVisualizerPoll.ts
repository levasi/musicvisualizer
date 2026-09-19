'use client'

import { useEffect, useState, type RefObject } from 'react'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'

export interface VisualizerLiveState {
  state: MusicVisualizerHandle['state']
  fileName: string
  playbackVolume: number
  playbackMuted: boolean
  playbackLoop: boolean
  exportStatus: MusicVisualizerHandle['exportStatus']
  exportProgress: number
  exportError: string | null
  exportSuccessMessage: string | null
  supportsRemotionExport: boolean
  isFullscreen: boolean
  isFullscreenSupported: boolean
  canExport: boolean
  isExporting: boolean
}

function readVisualizerLive(handle: MusicVisualizerHandle | null): VisualizerLiveState | null {
  if (!handle?.state) return null

  const exportStatus = handle.exportStatus ?? 'idle'
  const isReady = typeof handle.isReady === 'boolean' ? handle.isReady : false

  return {
    state: handle.state,
    fileName: handle.fileName ?? '',
    playbackVolume: handle.playbackVolume ?? 1,
    playbackMuted: handle.playbackMuted ?? false,
    playbackLoop: handle.playbackLoop ?? false,
    exportStatus,
    exportProgress: handle.exportProgress ?? 0,
    exportError: handle.exportError ?? null,
    exportSuccessMessage: handle.exportSuccessMessage ?? null,
    supportsRemotionExport: handle.supportsRemotionExport ?? true,
    isFullscreen: handle.isFullscreen ?? false,
    isFullscreenSupported: handle.isFullscreenSupported ?? false,
    canExport: isReady && exportStatus === 'idle',
    isExporting: exportStatus !== 'idle',
  }
}

/** Poll a visualizer ref without re-rendering unrelated editor chrome (e.g. the layers sidebar). */
export function useVisualizerPoll(
  visualizerRef: RefObject<MusicVisualizerHandle | null> | null | undefined,
  intervalMs = 200,
) {
  const [live, setLive] = useState<VisualizerLiveState | null>(() =>
    visualizerRef ? readVisualizerLive(visualizerRef.current) : null,
  )

  useEffect(() => {
    if (!visualizerRef) return undefined

    const tick = () => setLive(readVisualizerLive(visualizerRef.current))
    tick()
    const id = window.setInterval(tick, intervalMs)
    return () => window.clearInterval(id)
  }, [visualizerRef, intervalMs])

  return live
}
