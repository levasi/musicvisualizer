import { Composition, registerRoot } from 'remotion'
import type { ComponentType } from 'react'
import { VisualizerComposition, type VisualizerCompositionProps } from '~/remotion/VisualizerComposition'
import { DEFAULT_EXPORT_FPS, exportDimensionsForAspect } from '~/engine/export/exportDimensions'
import { DEFAULT_SETTINGS } from '~/types/visualizer'

const { width, height } = exportDimensionsForAspect(DEFAULT_SETTINGS.aspectRatio)

const defaultProps: VisualizerCompositionProps = {
  exportId: '',
  settings: DEFAULT_SETTINGS,
  audioSrc: '',
  width,
  height,
  transparent: false,
  trimBeforeFrames: 0,
  trimAfterFrames: undefined,
}

const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="VisualizerExport"
      component={VisualizerComposition as unknown as ComponentType<Record<string, unknown>>}
      durationInFrames={30 * DEFAULT_EXPORT_FPS}
      fps={DEFAULT_EXPORT_FPS}
      width={width}
      height={height}
      defaultProps={defaultProps}
    />
  )
}

registerRoot(RemotionRoot)
