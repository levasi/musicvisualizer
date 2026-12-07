'use client'

import type { RefObject } from 'react'
import type { AspectLayouts, AspectRatio } from '@/types/visualizer'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { EditorCanvasTools, EditorCanvasRightTools } from '@/components/editor/EditorCanvasTools'

interface EditorCanvasToolsClusterProps {
  aspectRatio: AspectRatio
  aspectLayouts?: AspectLayouts
  onAspectRatioChange: (aspectRatio: AspectRatio) => void
  visualizerRef: RefObject<MusicVisualizerHandle | null>
  spectrumVisible: boolean
  onToggleSpectrum: () => void
  thirdsGridVisible: boolean
  onToggleThirdsGrid: () => void
  layerSnapEnabled: boolean
  onToggleLayerSnap: () => void
}

/** Left + right canvas rails — render a fresh instance per mount point. */
export function EditorCanvasToolsCluster({
  aspectRatio,
  aspectLayouts,
  onAspectRatioChange,
  visualizerRef,
  spectrumVisible,
  onToggleSpectrum,
  thirdsGridVisible,
  onToggleThirdsGrid,
  layerSnapEnabled,
  onToggleLayerSnap,
}: EditorCanvasToolsClusterProps) {
  return (
    <>
      <EditorCanvasTools
        value={aspectRatio}
        aspectLayouts={aspectLayouts}
        onChange={onAspectRatioChange}
        visualizerRef={visualizerRef}
        onToggleFullscreen={() => void visualizerRef.current?.toggleFullscreen()}
        onResetCanvasView={() => visualizerRef.current?.resetCanvasView()}
      />
      <EditorCanvasRightTools
        spectrumVisible={spectrumVisible}
        onToggleSpectrum={onToggleSpectrum}
        thirdsGridVisible={thirdsGridVisible}
        onToggleThirdsGrid={onToggleThirdsGrid}
        layerSnapEnabled={layerSnapEnabled}
        onToggleLayerSnap={onToggleLayerSnap}
      />
    </>
  )
}
