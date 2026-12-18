import type { CSSProperties, ReactNode } from 'react'
import {
  Activity,
  AudioLines,
  AudioWaveform,
  Box,
  CassetteTape,
  CircleDot,
  CloudFog,
  Cloudy,
  Lightbulb,
  Film,
  Disc3,
  FlaskConical,
  Shapes,
  Snowflake,
  Sparkles,
} from 'lucide-react'
import {
  LAYER_TYPE_LABELS,
  type ColorLayer,
  type ImageLayer,
  type LayerType,
  type ShaderLayer,
  type ShapeLayer,
  type TextLayer,
  type VideoLayer,
  type VisualizerLayer,
} from '@/types/layers'

/** Layer types with a dedicated header thumbnail; anything else gets the dashed "?" placeholder. */
export const THUMB_LAYER_TYPES = new Set<string>([
  'image', 'video', 'text', 'timer', 'specific', 'circularBars', 'waveform', 'stereoTrace',
  'snow', 'discoLights', 'mist', 'mist3d', 'lights3d', 'stars', 'spectrogram', 'cassette', 'color', 'shape', 'object3d', 'shader',
])

const THUMB_CONTENT: Partial<Record<LayerType, ReactNode>> = {
  text: 'Aa',
  timer: '0:00',
  specific: '◎',
  circularBars: <CircleDot aria-hidden />,
  waveform: <AudioWaveform aria-hidden />,
  stereoTrace: <Activity aria-hidden />,
  snow: <Snowflake aria-hidden />,
  discoLights: <Disc3 aria-hidden />,
  stars: <Sparkles aria-hidden />,
  spectrogram: <AudioLines aria-hidden />,
  mist: <CloudFog aria-hidden />,
  mist3d: <Cloudy aria-hidden />,
  lights3d: <Lightbulb aria-hidden />,
  cassette: <CassetteTape aria-hidden />,
  color: null,
  shape: <Shapes aria-hidden />,
  object3d: <Box aria-hidden />,
  shader: <FlaskConical aria-hidden />,
}

/** Header thumbnail contents for a layer row. */
export function LayerThumbContent({ layer }: { layer: VisualizerLayer }) {
  if (layer.type === 'image' && (layer as ImageLayer).imageUrl) {
    return <img src={(layer as ImageLayer).imageUrl!} alt="" draggable={false} />
  }
  if (layer.type === 'video') {
    const { videoUrl } = layer as VideoLayer
    if (!videoUrl) return <Film className="layer-accordion-thumb-dim" aria-hidden />
    return (
      <>
        <video src={videoUrl} muted playsInline preload="metadata" />
        <span className="layer-accordion-thumb-overlay">
          <Film aria-hidden />
        </span>
      </>
    )
  }
  return <>{layer.type in THUMB_CONTENT ? THUMB_CONTENT[layer.type] : '?'}</>
}

/** Inline thumbnail style: a monospace timer, a color swatch, or the shape fill. */
export function layerThumbStyle(layer: VisualizerLayer): CSSProperties | undefined {
  if (layer.type === 'timer') return { fontFamily: 'ui-monospace, monospace' }
  if (layer.type === 'color') {
    const color = layer as ColorLayer
    return {
      background:
        color.fillType === 'solid'
          ? color.solidColor
          : `linear-gradient(135deg, ${color.gradientStartColor ?? '#6366f1'}, ${color.gradientEndColor ?? '#ec4899'})`,
    }
  }
  if (layer.type === 'shape') return { background: (layer as ShapeLayer).fillColor ?? '#8dba13' }
  return undefined
}

export function layerHasContent(layer: VisualizerLayer) {
  if (layer.type === 'image') return !!(layer as ImageLayer).imageUrl
  if (layer.type === 'video') return !!(layer as VideoLayer).videoUrl
  if (layer.type === 'text') return !!(layer as TextLayer).text.trim()
  if (layer.type === 'shader') return !!(layer as ShaderLayer).presetId
  return THUMB_LAYER_TYPES.has(layer.type)
}

const EMPTY_LAYER_LABELS: Partial<Record<LayerType, string>> = {
  text: 'Empty text',
  timer: 'Track timer',
  specific: 'Template controls',
  circularBars: 'Radial spectrum',
  waveform: 'Pulse ribbon',
  stereoTrace: 'Stereo XY scope',
  snow: 'Snowfall',
  discoLights: 'Light show',
  stars: 'Starfield',
  spectrogram: 'Spectrogram',
  mist: 'Drifting fog',
  mist3d: 'Volumetric fog',
  lights3d: '3D stage lights',
  cassette: 'Cassette tape',
  color: 'Color fill',
  shape: 'Shape',
  object3d: 'Empty 3D text',
  video: 'No video',
}

/** Secondary line under the layer name: its type, or what it is still missing. */
export function layerTypeLine(layer: VisualizerLayer): string {
  if (layerHasContent(layer)) return LAYER_TYPE_LABELS[layer.type] ?? layer.type
  return EMPTY_LAYER_LABELS[layer.type] ?? 'No image'
}
