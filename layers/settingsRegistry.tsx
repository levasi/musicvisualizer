import type { DragEvent, ReactNode } from 'react'
import type { LayerType, VisualizerLayer } from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { VisualizerSettings } from '@/types/visualizer'
import type { ShaderPreset } from '@/types/shaderPreset'
import type { Object3DTemplate } from '@/types/object3dTemplate'
import { isSpecificLayer } from '@/types/specificLayer'
import { ImageLayerSettings } from '@/layers/image/Settings'
import { VideoLayerSettings } from '@/layers/video/Settings'
import { TextLayerSettings } from '@/layers/text/Settings'
import { TimerLayerSettings } from '@/layers/timer/Settings'
import { SpecificLayerSettings } from '@/layers/specific/Settings'
import { CircularBarsLayerSettings } from '@/layers/circularBars/Settings'
import { WaveformLayerSettings } from '@/layers/waveform/Settings'
import { StereoTraceLayerSettings } from '@/layers/stereoTrace/Settings'
import { SnowLayerSettings } from '@/layers/snow/Settings'
import { DiscoLightsLayerSettings } from '@/layers/discoLights/Settings'
import { MistLayerSettings } from '@/layers/mist/Settings'
import { SpectrogramLayerSettings } from '@/layers/spectrogram/Settings'
import { Mist3DLayerSettings } from '@/layers/mist3d/Settings'
import { Lights3DLayerSettings } from '@/layers/lights3d/Settings'
import { StarsLayerSettings } from '@/layers/stars/Settings'
import { CassetteLayerSettings } from '@/layers/cassette/Settings'
import { ColorLayerSettings } from '@/layers/color/Settings'
import { ShapeLayerSettings } from '@/layers/shape/Settings'
import { Object3DLayerSettings } from '@/layers/object3d/Settings'
import { ShaderLayerSettings } from '@/layers/shader/Settings'
import { LayerBlendModeField } from '@/layers/shared/fields/LayerBlendModeField'

/** Everything the host panel provides to a layer's settings UI. */
export interface LayerSettingsServices {
  settings: VisualizerSettings
  onUpdateSettings: (partial: Partial<VisualizerSettings>) => void
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio: boolean
  patchLayer: (layerId: string, partial: Partial<VisualizerLayer>) => void
  patchLayerModulations: (layerId: string, mod: LayerParamModulations) => void
  media: {
    isImageDragging: boolean
    setImageDragging: (dragging: boolean) => void
    isVideoDragging: boolean
    setVideoDragging: (dragging: boolean) => void
    drop: (e: DragEvent, layerId: string) => void
    uploadImage: (layerId: string) => void
    uploadVideo: (layerId: string) => void
    applyImageUrl: (layerId: string, url: string) => void
  }
  catalogs: {
    shaderPresets: ShaderPreset[]
    object3dTemplates: Object3DTemplate[]
  }
}

type LayerOf<T extends LayerType> = Extract<VisualizerLayer, { type: T }>

interface LayerSettingsEntry<L extends VisualizerLayer> {
  /** `leading` is shared UI (the blend mode field) an `ownsBody` component renders first. */
  render: (
    layer: L,
    baseline: L | undefined,
    services: LayerSettingsServices,
    leading: ReactNode,
  ) => ReactNode
  /** The settings component renders its own `layer-accordion-body` wrapper (e.g. as a drop zone). */
  ownsBody?: boolean
}

type LayerSettingsRegistry = { [T in LayerType]?: LayerSettingsEntry<LayerOf<T>> }

/** Props every standard layer settings component accepts. */
function baseProps<L extends VisualizerLayer>(
  layer: L,
  baselineLayer: L | undefined,
  s: LayerSettingsServices,
) {
  return {
    layer,
    baselineLayer,
    frequencyBands: s.frequencyBands,
    layerFieldResetBtnClass: s.layerFieldResetBtnClass,
    studio: s.studio,
    onPatch: (partial: Partial<L>) => s.patchLayer(layer.id, partial as Partial<VisualizerLayer>),
    onPatchModulations: (mod: LayerParamModulations) => s.patchLayerModulations(layer.id, mod),
  }
}

const LAYER_SETTINGS: LayerSettingsRegistry = {
  image: {
    ownsBody: true,
    render: (layer, baseline, s, leading) => (
      <ImageLayerSettings
        {...baseProps(layer, baseline, s)}
        leading={leading}
        isDragging={s.media.isImageDragging}
        onDragStateChange={s.media.setImageDragging}
        onDrop={(e) => s.media.drop(e, layer.id)}
        onUploadClick={() => s.media.uploadImage(layer.id)}
        onApplyImageUrl={(url) => s.media.applyImageUrl(layer.id, url)}
      />
    ),
  },
  video: {
    ownsBody: true,
    render: (layer, baseline, s, leading) => (
      <VideoLayerSettings
        {...baseProps(layer, baseline, s)}
        leading={leading}
        isDragging={s.media.isVideoDragging}
        onDragStateChange={s.media.setVideoDragging}
        onDrop={(e) => s.media.drop(e, layer.id)}
        onUploadClick={() => s.media.uploadVideo(layer.id)}
      />
    ),
  },
  text: { render: (l, b, s) => <TextLayerSettings {...baseProps(l, b, s)} /> },
  timer: { render: (l, b, s) => <TimerLayerSettings {...baseProps(l, b, s)} /> },
  specific: {
    render: (layer, _baseline, s) =>
      isSpecificLayer(layer) ? (
        <SpecificLayerSettings
          layer={layer}
          settings={s.settings}
          onUpdateSettings={s.onUpdateSettings}
        />
      ) : null,
  },
  circularBars: { render: (l, b, s) => <CircularBarsLayerSettings {...baseProps(l, b, s)} /> },
  waveform: { render: (l, b, s) => <WaveformLayerSettings {...baseProps(l, b, s)} /> },
  stereoTrace: { render: (l, b, s) => <StereoTraceLayerSettings {...baseProps(l, b, s)} /> },
  snow: { render: (l, b, s) => <SnowLayerSettings {...baseProps(l, b, s)} /> },
  discoLights: { render: (l, b, s) => <DiscoLightsLayerSettings {...baseProps(l, b, s)} /> },
  mist: { render: (l, b, s) => <MistLayerSettings {...baseProps(l, b, s)} /> },
  spectrogram: { render: (l, b, s) => <SpectrogramLayerSettings {...baseProps(l, b, s)} /> },
  mist3d: { render: (l, b, s) => <Mist3DLayerSettings {...baseProps(l, b, s)} /> },
  lights3d: { render: (l, b, s) => <Lights3DLayerSettings {...baseProps(l, b, s)} /> },
  stars: { render: (l, b, s) => <StarsLayerSettings {...baseProps(l, b, s)} /> },
  cassette: { render: (l, b, s) => <CassetteLayerSettings {...baseProps(l, b, s)} /> },
  color: { render: (l, b, s) => <ColorLayerSettings {...baseProps(l, b, s)} /> },
  shape: { render: (l, b, s) => <ShapeLayerSettings {...baseProps(l, b, s)} /> },
  object3d: {
    render: (l, b, s) => (
      <Object3DLayerSettings {...baseProps(l, b, s)} templates={s.catalogs.object3dTemplates} />
    ),
  },
  shader: {
    render: (l, b, s) => (
      <ShaderLayerSettings {...baseProps(l, b, s)} presets={s.catalogs.shaderPresets} />
    ),
  },
}

/**
 * Settings UI for a layer, or null when its type has none.
 * `baseline` is only used when it is the same layer type.
 */
export function renderLayerSettings(
  layer: VisualizerLayer,
  baseline: VisualizerLayer | undefined,
  services: LayerSettingsServices,
): { node: ReactNode; ownsBody: boolean } | null {
  const entry = LAYER_SETTINGS[layer.type] as LayerSettingsEntry<VisualizerLayer> | undefined
  if (!entry) return null
  const sameTypeBaseline = baseline?.type === layer.type ? baseline : undefined
  // Template-specific layers are not drawn by the compositor, so blending does not apply.
  const leading =
    layer.type === 'specific' ? null : (
      <LayerBlendModeField
        value={layer.blendMode}
        resetValue={sameTypeBaseline?.blendMode}
        resetBtnClass={services.layerFieldResetBtnClass}
        onChange={(blendMode) => services.patchLayer(layer.id, { blendMode })}
      />
    )
  const ownsBody = !!entry.ownsBody
  const content = entry.render(layer, sameTypeBaseline, services, leading)
  return {
    node: ownsBody ? content : (
      <>
        {leading}
        {content}
      </>
    ),
    ownsBody,
  }
}
