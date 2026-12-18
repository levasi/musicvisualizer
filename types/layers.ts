import type { SpecificLayer } from '@/layers/specific/model'
import { CIRCULAR_BARS_LAYER_LABEL } from '@/layers/circularBars/model'
import { WAVEFORM_LAYER_LABEL } from '@/layers/waveform/model'
import { STEREO_TRACE_LAYER_LABEL } from '@/layers/stereoTrace/model'
import { IMAGE_LAYER_LABEL, type ImageLayer } from '@/layers/image/model'
import { VIDEO_LAYER_LABEL, type VideoLayer } from '@/layers/video/model'
import { TEXT_LAYER_LABEL, type TextLayer } from '@/layers/text/model'
import { TIMER_LAYER_LABEL, type TimerLayer } from '@/layers/timer/model'
import { COLOR_LAYER_LABEL, type ColorLayer } from '@/layers/color/model'
import { SHAPE_LAYER_LABEL, type ShapeLayer } from '@/layers/shape/model'
import { TEXT3D_LAYER_LABEL, type Text3DLayer } from '@/layers/text3d/model'
import { OBJECT3D_LAYER_LABEL, type Object3DLayer } from '@/layers/object3d/model'
import { SHADER_LAYER_LABEL, type ShaderLayer } from '@/layers/shader/model'
import { SNOW_LAYER_LABEL } from '@/layers/snow/model'
import type { CircularBarsLayer } from '@/layers/circularBars/model'
import type { WaveformLayer } from '@/layers/waveform/model'
import type { StereoTraceLayer } from '@/layers/stereoTrace/model'
import type { LayerType } from '@/layers/shared/base'

export type { SpecificLayer } from '@/layers/specific/model'
export type {
  SpecificControl,
  SpecificControlInput,
} from '@/layers/specific/model'
export {
  normalizeSpecificControls,
  normalizeSpecificLayer,
  createSpecificLayer,
  isSpecificLayer,
  SPECIFIC_LAYER_DEFAULTS,
} from '@/layers/specific/model'

export {
  BASE_LAYER_DEFAULTS,
  EMPTY_LAYER_AUDIO_ANIMATION,
  IMAGE_LAYER_ANIMATION_DEFAULTS,
  LAYER_ANIM_PROPERTIES,
  LAYER_AUDIO_DRIVE_LABELS,
  LAYER_NAME_DISPLAY_MAX_LENGTH,
  LAYER_NAME_MAX_LENGTH,
  TEXT_LAYER_ANIMATION_DEFAULTS,
  TIMER_LAYER_ANIMATION_DEFAULTS,
  VIDEO_LAYER_ANIMATION_DEFAULTS,
  clampLayerName,
  limitLayerNameLength,
  resolveLayerAxisScale,
  type BaseLayer,
  type LayerAnimProperty,
  type LayerAudioAnimation,
  type LayerAudioDrive,
  type LayerType,
} from '@/layers/shared/base'

export type {
  StyledTextLayerFields,
  TextAlign,
  TextFontStyle,
  TextTransform,
} from '@/layers/shared/textFields'
export { TEXT_TRANSFORM_LABELS } from '@/layers/shared/textFields'

export type { ImageFitMode } from '@/layers/shared/media'
export { IMAGE_FIT_LABELS, normalizeFilmGrain } from '@/layers/shared/media'

export {
  CIRCULAR_BARS_LAYER_DEFAULTS,
  CIRCULAR_BARS_LAYER_PARAM_KEYS,
  circularBarsLayersMatch,
  createCircularBarsLayer,
  isCircularBarsAtFactoryDefaults,
  normalizeCircularBarsStyle,
  resetCircularBarsToFactory,
  type CircularBarsLayer,
} from '@/layers/circularBars/model'

export {
  WAVEFORM_LAYER_DEFAULTS,
  WAVEFORM_PARAM_RANGES,
  WAVEFORM_STYLE_LABELS,
  clampWaveformParam,
  createWaveformLayer,
  isWaveformAtFactoryDefaults,
  normalizeWaveformStyle,
  resetWaveformToFactory,
  waveformLayersMatch,
  type WaveformLayer,
  type WaveformParamRangeKey,
  type WaveformStyle,
} from '@/layers/waveform/model'

export {
  STEREO_TRACE_LAYER_DEFAULTS,
  STEREO_TRACE_PARAM_RANGES,
  clampStereoTraceParam,
  createStereoTraceLayer,
  isStereoTraceAtFactoryDefaults,
  resetStereoTraceToFactory,
  stereoTraceLayersMatch,
  type StereoTraceLayer,
  type StereoTraceParamRangeKey,
} from '@/layers/stereoTrace/model'

export {
  IMAGE_LAYER_DEFAULTS,
  IMAGE_LAYER_PARAM_KEYS,
  createImageLayer,
  imageLayerFit,
  imageLayersMatch,
  isImageAtFactoryDefaults,
  resetImageToFactory,
  type ImageLayer,
} from '@/layers/image/model'

export {
  VIDEO_LAYER_DEFAULTS,
  VIDEO_LAYER_PARAM_KEYS,
  createVideoLayer,
  isVideoAtFactoryDefaults,
  resetVideoToFactory,
  videoLayerFit,
  videoLayersMatch,
  type VideoLayer,
} from '@/layers/video/model'

export {
  TEXT_LAYER_DEFAULTS,
  TEXT_LAYER_PARAM_KEYS,
  createTextLayer,
  isTextAtFactoryDefaults,
  resetTextToFactory,
  textLayerContentKey,
  textLayersMatch,
  type TextLayer,
} from '@/layers/text/model'

export {
  TIMER_LAYER_DEFAULTS,
  TIMER_LAYER_PARAM_KEYS,
  createTimerLayer,
  isTimerAtFactoryDefaults,
  resetTimerToFactory,
  timerLayerContentKey,
  timerLayerStyleKey,
  timerLayersMatch,
  type TimerLayer,
} from '@/layers/timer/model'

export type { ColorFillType } from '@/layers/color/model'
export {
  COLOR_LAYER_DEFAULTS,
  COLOR_LAYER_PARAM_KEYS,
  colorLayersMatch,
  createColorLayer,
  isColorAtFactoryDefaults,
  resetColorToFactory,
  type ColorLayer,
} from '@/layers/color/model'

export type { ShapeKind } from '@/layers/shape/model'
export { SHAPE_KIND_LABELS } from '@/layers/shape/model'
export {
  SHAPE_LAYER_DEFAULTS,
  SHAPE_LAYER_PARAM_KEYS,
  createShapeLayer,
  isShapeAtFactoryDefaults,
  resetShapeToFactory,
  shapeLayersMatch,
  type ShapeLayer,
} from '@/layers/shape/model'

export type { Text3DFontWeight, Text3DShadingStyle } from '@/layers/text3d/model'
export {
  DEFAULT_TEXT3D_FONT_ID,
  TEXT3D_LAYER_DEFAULTS,
  TEXT3D_LAYER_PARAM_KEYS,
  createText3DLayer,
  isText3DAtFactoryDefaults,
  resetText3DToFactory,
  text3dLayerGeometryKey,
  text3dLayersMatch,
  type Text3DLayer,
} from '@/layers/text3d/model'

export {
  OBJECT3D_LAYER_DEFAULTS,
  OBJECT3D_LAYER_PARAM_KEYS,
  createObject3DLayer,
  isObject3DAtFactoryDefaults,
  object3dLayersMatch,
  resetObject3DToFactory,
  type Object3DLayer,
} from '@/layers/object3d/model'

export type { ShaderUniformDrive } from '@/layers/shader/model'
export {
  SHADER_LAYER_DEFAULTS,
  SHADER_LAYER_PARAM_KEYS,
  createShaderLayer,
  isShaderAtFactoryDefaults,
  resetShaderToFactory,
  shaderLayersMatch,
  type ShaderLayer,
} from '@/layers/shader/model'

export {
  SNOW_LAYER_DEFAULTS,
  SNOW_LAYER_PARAM_KEYS,
  createSnowLayer,
  isSnowAtFactoryDefaults,
  snowLayersMatch,
  resetSnowToFactory,
  type SnowLayer,
} from '@/layers/snow/model'
import type { SnowLayer } from '@/layers/snow/model'

export {
  DISCO_LIGHTS_LAYER_DEFAULTS,
  DISCO_LIGHTS_LAYER_LABEL,
  DISCO_LIGHTS_LAYER_PARAM_KEYS,
  createDiscoLightsLayer,
  isDiscoLightsAtFactoryDefaults,
  discoLightsLayersMatch,
  resetDiscoLightsToFactory,
  type DiscoLightsLayer,
} from '@/layers/discoLights/model'
import type { DiscoLightsLayer } from '@/layers/discoLights/model'
import { DISCO_LIGHTS_LAYER_LABEL } from '@/layers/discoLights/model'

export {
  MIST_LAYER_DEFAULTS,
  MIST_LAYER_LABEL,
  MIST_LAYER_PARAM_KEYS,
  createMistLayer,
  isMistAtFactoryDefaults,
  mistLayersMatch,
  resetMistToFactory,
  type MistLayer,
} from '@/layers/mist/model'
import type { MistLayer } from '@/layers/mist/model'
import { MIST_LAYER_LABEL } from '@/layers/mist/model'

export {
  MIST3D_LAYER_DEFAULTS,
  MIST3D_LAYER_LABEL,
  MIST3D_LAYER_PARAM_KEYS,
  createMist3DLayer,
  isMist3DAtFactoryDefaults,
  mist3dLayersMatch,
  resetMist3DToFactory,
  type Mist3DLayer,
} from '@/layers/mist3d/model'
import type { Mist3DLayer } from '@/layers/mist3d/model'
import { MIST3D_LAYER_LABEL } from '@/layers/mist3d/model'
export {
  LIGHTS3D_LAYER_DEFAULTS,
  LIGHTS3D_LAYER_LABEL,
  LIGHTS3D_LAYER_PARAM_KEYS,
  createLights3DLayer,
  isLights3DAtFactoryDefaults,
  lights3dLayersMatch,
  resetLights3DToFactory,
  type Lights3DLayer,
} from '@/layers/lights3d/model'
import type { Lights3DLayer } from '@/layers/lights3d/model'
import { LIGHTS3D_LAYER_LABEL } from '@/layers/lights3d/model'

export {
  STARS_LAYER_DEFAULTS,
  STARS_LAYER_LABEL,
  STARS_LAYER_PARAM_KEYS,
  createStarsLayer,
  isStarsAtFactoryDefaults,
  starsLayersMatch,
  resetStarsToFactory,
  type StarsLayer,
} from '@/layers/stars/model'
import type { StarsLayer } from '@/layers/stars/model'
import { STARS_LAYER_LABEL } from '@/layers/stars/model'

export {
  SPECTROGRAM_LAYER_DEFAULTS,
  SPECTROGRAM_LAYER_LABEL,
  SPECTROGRAM_LAYER_PARAM_KEYS,
  createSpectrogramLayer,
  isSpectrogramAtFactoryDefaults,
  spectrogramLayersMatch,
  resetSpectrogramToFactory,
  type SpectrogramLayer,
} from '@/layers/spectrogram/model'
import type { SpectrogramLayer } from '@/layers/spectrogram/model'
import { SPECTROGRAM_LAYER_LABEL } from '@/layers/spectrogram/model'

export {
  CASSETTE_LAYER_DEFAULTS,
  CASSETTE_LAYER_LABEL,
  CASSETTE_LAYER_PARAM_KEYS,
  createCassetteLayer,
  isCassetteAtFactoryDefaults,
  cassetteLayersMatch,
  resetCassetteToFactory,
  type CassetteLayer,
} from '@/layers/cassette/model'
import type { CassetteLayer } from '@/layers/cassette/model'
import { CASSETTE_LAYER_LABEL } from '@/layers/cassette/model'

export type VisualizerLayer =
  | ImageLayer
  | VideoLayer
  | TextLayer
  | TimerLayer
  | SpecificLayer
  | CircularBarsLayer
  | WaveformLayer
  | StereoTraceLayer
  | ColorLayer
  | ShapeLayer
  | Text3DLayer
  | Object3DLayer
  | ShaderLayer
  | SnowLayer
  | DiscoLightsLayer
  | MistLayer
  | Mist3DLayer
  | Lights3DLayer
  | StarsLayer
  | SpectrogramLayer
  | CassetteLayer

export type TextLikeLayer = TextLayer | TimerLayer

export const LAYER_TYPE_LABELS: Record<LayerType, string> = {
  image: IMAGE_LAYER_LABEL,
  video: VIDEO_LAYER_LABEL,
  text: TEXT_LAYER_LABEL,
  timer: TIMER_LAYER_LABEL,
  specific: 'Effect',
  circularBars: CIRCULAR_BARS_LAYER_LABEL,
  waveform: WAVEFORM_LAYER_LABEL,
  stereoTrace: STEREO_TRACE_LAYER_LABEL,
  color: COLOR_LAYER_LABEL,
  shape: SHAPE_LAYER_LABEL,
  text3d: TEXT3D_LAYER_LABEL,
  object3d: OBJECT3D_LAYER_LABEL,
  shader: SHADER_LAYER_LABEL,
  snow: SNOW_LAYER_LABEL,
  discoLights: DISCO_LIGHTS_LAYER_LABEL,
  mist: MIST_LAYER_LABEL,
  mist3d: MIST3D_LAYER_LABEL,
  lights3d: LIGHTS3D_LAYER_LABEL,
  stars: STARS_LAYER_LABEL,
  spectrogram: SPECTROGRAM_LAYER_LABEL,
  cassette: CASSETTE_LAYER_LABEL,
}