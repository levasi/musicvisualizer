'use client'

import { AbsoluteFill } from 'remotion'
import { Audio } from '@remotion/media'
import { RemotionPixiCanvas } from '~/remotion/RemotionPixiCanvas'
import type { VisualizerSettings } from '~/types/visualizer'

export interface VisualizerCompositionProps {
  exportId: string
  settings: VisualizerSettings
  audioSrc: string
  width: number
  height: number
  transparent?: boolean
  trimBeforeFrames?: number
  trimAfterFrames?: number
}

export function VisualizerComposition({
  exportId,
  settings,
  audioSrc,
  width,
  height,
  transparent = false,
  trimBeforeFrames = 0,
  trimAfterFrames,
}: VisualizerCompositionProps) {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: transparent ? 'transparent' : settings.backgroundColor,
      }}
    >
      <RemotionPixiCanvas
        exportId={exportId}
        settings={settings}
        width={width}
        height={height}
        transparent={transparent}
      />
      <Audio
        src={audioSrc}
        trimBefore={trimBeforeFrames}
        trimAfter={trimAfterFrames}
      />
    </AbsoluteFill>
  )
}
