import type { LayerParamKey } from '~/types/layerParamModulation'
import type { LayerType } from '@/layers/shared/base'
import type {
  LayerAudioNeed,
  LayerCatalogMeta,
  LayerRenderMode,
} from '@/layers/shared/contracts'
import {
  collectProjectAudioNeeds,
  projectNeedsReactive,
  projectNeedsStereo,
} from '@/layers/shared/contracts'
import type { CircularBarsLayer } from '@/layers/circularBars/model'
import {
  CIRCULAR_BARS_LAYER_DEFAULTS,
  CIRCULAR_BARS_LAYER_LABEL,
  CIRCULAR_BARS_LAYER_PARAM_KEYS,
  circularBarsLayersMatch,
  createCircularBarsLayer,
  isCircularBarsAtFactoryDefaults,
  resetCircularBarsToFactory,
} from '@/layers/circularBars/model'
import type { WaveformLayer } from '@/layers/waveform/model'
import {
  WAVEFORM_LAYER_LABEL,
  WAVEFORM_LAYER_PARAM_KEYS,
  WAVEFORM_LAYER_DEFAULTS,
  createWaveformLayer,
  isWaveformAtFactoryDefaults,
  resetWaveformToFactory,
  waveformLayersMatch,
} from '@/layers/waveform/model'
import type { ImageLayer } from '@/layers/image/model'
import {
  IMAGE_LAYER_DEFAULTS,
  IMAGE_LAYER_LABEL,
  IMAGE_LAYER_PARAM_KEYS,
  createImageLayer,
  imageLayersMatch,
  isImageAtFactoryDefaults,
  resetImageToFactory,
} from '@/layers/image/model'
import type { VideoLayer } from '@/layers/video/model'
import {
  VIDEO_LAYER_DEFAULTS,
  VIDEO_LAYER_LABEL,
  VIDEO_LAYER_PARAM_KEYS,
  createVideoLayer,
  isVideoAtFactoryDefaults,
  resetVideoToFactory,
  videoLayersMatch,
} from '@/layers/video/model'
import type { TextLayer } from '@/layers/text/model'
import {
  TEXT_LAYER_DEFAULTS,
  TEXT_LAYER_LABEL,
  TEXT_LAYER_PARAM_KEYS,
  createTextLayer,
  isTextAtFactoryDefaults,
  resetTextToFactory,
  textLayersMatch,
} from '@/layers/text/model'
import type { TimerLayer } from '@/layers/timer/model'
import {
  TIMER_LAYER_DEFAULTS,
  TIMER_LAYER_LABEL,
  TIMER_LAYER_PARAM_KEYS,
  createTimerLayer,
  isTimerAtFactoryDefaults,
  resetTimerToFactory,
  timerLayersMatch,
} from '@/layers/timer/model'
import type { SpecificLayer } from '@/layers/specific/model'
import {
  SPECIFIC_LAYER_DEFAULTS,
  SPECIFIC_LAYER_LABEL,
  SPECIFIC_LAYER_PARAM_KEYS,
  createSpecificLayer,
  isSpecificAtFactoryDefaults,
  resetSpecificToFactory,
  specificLayersMatch,
} from '@/layers/specific/model'
import type { ColorLayer } from '@/layers/color/model'
import {
  COLOR_LAYER_DEFAULTS,
  COLOR_LAYER_LABEL,
  COLOR_LAYER_PARAM_KEYS,
  createColorLayer,
  colorLayersMatch,
  isColorAtFactoryDefaults,
  resetColorToFactory,
} from '@/layers/color/model'
import type { ShapeLayer } from '@/layers/shape/model'
import {
  SHAPE_LAYER_DEFAULTS,
  SHAPE_LAYER_LABEL,
  SHAPE_LAYER_PARAM_KEYS,
  createShapeLayer,
  isShapeAtFactoryDefaults,
  resetShapeToFactory,
  shapeLayersMatch,
} from '@/layers/shape/model'
import type { Text3DLayer } from '@/layers/text3d/model'
import {
  TEXT3D_LAYER_DEFAULTS,
  TEXT3D_LAYER_LABEL,
  TEXT3D_LAYER_PARAM_KEYS,
  createText3DLayer,
  isText3DAtFactoryDefaults,
  resetText3DToFactory,
  text3dLayersMatch,
} from '@/layers/text3d/model'
import type { Object3DLayer } from '@/layers/object3d/model'
import {
  OBJECT3D_LAYER_DEFAULTS,
  OBJECT3D_LAYER_LABEL,
  OBJECT3D_LAYER_PARAM_KEYS,
  createObject3DLayer,
  isObject3DAtFactoryDefaults,
  object3dLayersMatch,
  resetObject3DToFactory,
} from '@/layers/object3d/model'
import type { ShaderLayer } from '@/layers/shader/model'
import {
  SHADER_LAYER_DEFAULTS,
  SHADER_LAYER_LABEL,
  SHADER_LAYER_PARAM_KEYS,
  createShaderLayer,
  isShaderAtFactoryDefaults,
  resetShaderToFactory,
  shaderLayersMatch,
} from '@/layers/shader/model'
import type { StereoTraceLayer } from '@/layers/stereoTrace/model'
import {
  STEREO_TRACE_LAYER_DEFAULTS,
  STEREO_TRACE_LAYER_LABEL,
  STEREO_TRACE_LAYER_PARAM_KEYS,
  createStereoTraceLayer,
  isStereoTraceAtFactoryDefaults,
  resetStereoTraceToFactory,
  stereoTraceLayersMatch,
} from '@/layers/stereoTrace/model'
import type { DiscoLightsLayer } from '@/layers/discoLights/model'
import {
  DISCO_LIGHTS_LAYER_DEFAULTS,
  DISCO_LIGHTS_LAYER_LABEL,
  DISCO_LIGHTS_LAYER_PARAM_KEYS,
  createDiscoLightsLayer,
  discoLightsLayersMatch,
  isDiscoLightsAtFactoryDefaults,
  resetDiscoLightsToFactory,
} from '@/layers/discoLights/model'
import type { SnowLayer } from '@/layers/snow/model'
import {
  SNOW_LAYER_DEFAULTS,
  SNOW_LAYER_LABEL,
  SNOW_LAYER_PARAM_KEYS,
  createSnowLayer,
  isSnowAtFactoryDefaults,
  snowLayersMatch,
  resetSnowToFactory,
} from '@/layers/snow/model'
import type { MistLayer } from '@/layers/mist/model'
import {
  MIST_LAYER_DEFAULTS,
  MIST_LAYER_LABEL,
  MIST_LAYER_PARAM_KEYS,
  createMistLayer,
  isMistAtFactoryDefaults,
  mistLayersMatch,
  resetMistToFactory,
} from '@/layers/mist/model'
import type { Mist3DLayer } from '@/layers/mist3d/model'
import {
  MIST3D_LAYER_DEFAULTS,
  MIST3D_LAYER_LABEL,
  MIST3D_LAYER_PARAM_KEYS,
  createMist3DLayer,
  isMist3DAtFactoryDefaults,
  mist3dLayersMatch,
  resetMist3DToFactory,
} from '@/layers/mist3d/model'
import type { Lights3DLayer } from '@/layers/lights3d/model'
import {
  LIGHTS3D_LAYER_DEFAULTS,
  LIGHTS3D_LAYER_LABEL,
  LIGHTS3D_LAYER_PARAM_KEYS,
  createLights3DLayer,
  isLights3DAtFactoryDefaults,
  lights3dLayersMatch,
  resetLights3DToFactory,
} from '@/layers/lights3d/model'
import type { StarsLayer } from '@/layers/stars/model'
import {
  STARS_LAYER_DEFAULTS,
  STARS_LAYER_LABEL,
  STARS_LAYER_PARAM_KEYS,
  createStarsLayer,
  isStarsAtFactoryDefaults,
  starsLayersMatch,
  resetStarsToFactory,
} from '@/layers/stars/model'
import type { SpectrogramLayer } from '@/layers/spectrogram/model'
import {
  SPECTROGRAM_LAYER_DEFAULTS,
  SPECTROGRAM_LAYER_LABEL,
  SPECTROGRAM_LAYER_PARAM_KEYS,
  createSpectrogramLayer,
  isSpectrogramAtFactoryDefaults,
  resetSpectrogramToFactory,
  spectrogramLayersMatch,
} from '@/layers/spectrogram/model'
import type { CassetteLayer } from '@/layers/cassette/model'
import {
  CASSETTE_LAYER_DEFAULTS,
  CASSETTE_LAYER_LABEL,
  CASSETTE_LAYER_PARAM_KEYS,
  createCassetteLayer,
  isCassetteAtFactoryDefaults,
  cassetteLayersMatch,
  resetCassetteToFactory,
} from '@/layers/cassette/model'

export type LayerDefinition<T extends LayerType = LayerType> = {
  type: T
  label: string
  paramKeys: readonly LayerParamKey[]
  defaults: Record<string, unknown>
  create: (partial?: Record<string, unknown>) => { type: T; id: string }
  isAtFactoryDefaults: (layer: { type: T }) => boolean
  matchesBaseline: (layer: { type: T }, baseline: { type: T }) => boolean
  resetToFactory: (layer: { type: T; id: string }) => { type: T; id: string }
  mergeTransformsForSave?: boolean
  /** Audio buses this layer reads. Empty = visual-only. */
  audioNeeds: readonly LayerAudioNeed[]
  /** sprite = shared compositor sprites; custom = renderRegistry factory. */
  renderMode: LayerRenderMode
  /** Add Layer dialog metadata (omit for template-picker types). */
  catalog?: LayerCatalogMeta
}

const waveformDefinition = {
  type: 'waveform' as const,
  label: WAVEFORM_LAYER_LABEL,
  paramKeys: WAVEFORM_LAYER_PARAM_KEYS,
  defaults: WAVEFORM_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createWaveformLayer(partial as Partial<WaveformLayer>),
  isAtFactoryDefaults: (layer: { type: 'waveform' }) =>
    isWaveformAtFactoryDefaults(layer as WaveformLayer),
  matchesBaseline: (layer: { type: 'waveform' }, baseline: { type: 'waveform' }) =>
    waveformLayersMatch(layer as WaveformLayer, baseline as WaveformLayer),
  resetToFactory: (layer: { type: 'waveform'; id: string }) =>
    resetWaveformToFactory(layer as WaveformLayer),
  mergeTransformsForSave: true,
  audioNeeds: ['fft', 'reactive'],
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Waveform',
    category: 'spectrum',
    description: 'Frequency ribbon across the canvas',
    keywords: ['fft', 'spectrum', 'oscilloscope', 'wave'],
    icon: 'waveform',
    appButton: 'add-layer-waveform',
  },
} satisfies LayerDefinition<'waveform'>

const circularBarsDefinition = {
  type: 'circularBars' as const,
  label: CIRCULAR_BARS_LAYER_LABEL,
  paramKeys: CIRCULAR_BARS_LAYER_PARAM_KEYS,
  defaults: CIRCULAR_BARS_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createCircularBarsLayer(partial as Partial<CircularBarsLayer>),
  isAtFactoryDefaults: (layer: { type: 'circularBars' }) =>
    isCircularBarsAtFactoryDefaults(layer as CircularBarsLayer),
  matchesBaseline: (layer: { type: 'circularBars' }, baseline: { type: 'circularBars' }) =>
    circularBarsLayersMatch(layer as CircularBarsLayer, baseline as CircularBarsLayer),
  resetToFactory: (layer: { type: 'circularBars'; id: string }) =>
    resetCircularBarsToFactory(layer as CircularBarsLayer),
  mergeTransformsForSave: true,
  audioNeeds: ['fft', 'reactive'],
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Bars',
    category: 'spectrum',
    description: 'Radial FFT bars around a center point',
    keywords: ['circle', 'bars', 'fft', 'radial'],
    icon: 'circularBars',
    appButton: 'add-layer-circular-bars',
  },
} satisfies LayerDefinition<'circularBars'>

const imageDefinition = {
  type: 'image' as const,
  label: IMAGE_LAYER_LABEL,
  paramKeys: IMAGE_LAYER_PARAM_KEYS,
  defaults: IMAGE_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) => createImageLayer(partial as Partial<ImageLayer>),
  isAtFactoryDefaults: (layer: { type: 'image' }) => isImageAtFactoryDefaults(layer as ImageLayer),
  matchesBaseline: (layer: { type: 'image' }, baseline: { type: 'image' }) =>
    imageLayersMatch(layer as ImageLayer, baseline as ImageLayer),
  resetToFactory: (layer: { type: 'image'; id: string }) => resetImageToFactory(layer as ImageLayer),
  audioNeeds: [],
  renderMode: 'sprite',
  catalog: {
    namePrefix: 'Image',
    category: 'media',
    description: 'Upload or link an image asset',
    keywords: ['photo', 'picture', 'artwork', 'media'],
    icon: 'image',
    appButton: 'add-layer-image',
  },
} satisfies LayerDefinition<'image'>

const videoDefinition = {
  type: 'video' as const,
  label: VIDEO_LAYER_LABEL,
  paramKeys: VIDEO_LAYER_PARAM_KEYS,
  defaults: VIDEO_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) => createVideoLayer(partial as Partial<VideoLayer>),
  isAtFactoryDefaults: (layer: { type: 'video' }) => isVideoAtFactoryDefaults(layer as VideoLayer),
  matchesBaseline: (layer: { type: 'video' }, baseline: { type: 'video' }) =>
    videoLayersMatch(layer as VideoLayer, baseline as VideoLayer),
  resetToFactory: (layer: { type: 'video'; id: string }) => resetVideoToFactory(layer as VideoLayer),
  audioNeeds: [],
  renderMode: 'sprite',
  catalog: {
    namePrefix: 'Video',
    category: 'media',
    description: 'Play a video clip on the canvas',
    keywords: ['movie', 'clip', 'footage', 'media'],
    icon: 'video',
    appButton: 'add-layer-video',
  },
} satisfies LayerDefinition<'video'>

const textDefinition = {
  type: 'text' as const,
  label: TEXT_LAYER_LABEL,
  paramKeys: TEXT_LAYER_PARAM_KEYS,
  defaults: TEXT_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) => createTextLayer(partial as Partial<TextLayer>),
  isAtFactoryDefaults: (layer: { type: 'text' }) => isTextAtFactoryDefaults(layer as TextLayer),
  matchesBaseline: (layer: { type: 'text' }, baseline: { type: 'text' }) =>
    textLayersMatch(layer as TextLayer, baseline as TextLayer),
  resetToFactory: (layer: { type: 'text'; id: string }) => resetTextToFactory(layer as TextLayer),
  mergeTransformsForSave: true,
  audioNeeds: [],
  renderMode: 'sprite',
  catalog: {
    namePrefix: 'Text',
    category: 'text',
    description: 'Styled 2D title or lyric line',
    keywords: ['title', 'font', 'label', 'type'],
    icon: 'text',
    appButton: 'add-layer-text',
  },
} satisfies LayerDefinition<'text'>

const timerDefinition = {
  type: 'timer' as const,
  label: TIMER_LAYER_LABEL,
  paramKeys: TIMER_LAYER_PARAM_KEYS,
  defaults: TIMER_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) => createTimerLayer(partial as Partial<TimerLayer>),
  isAtFactoryDefaults: (layer: { type: 'timer' }) => isTimerAtFactoryDefaults(layer as TimerLayer),
  matchesBaseline: (layer: { type: 'timer' }, baseline: { type: 'timer' }) =>
    timerLayersMatch(layer as TimerLayer, baseline as TimerLayer),
  resetToFactory: (layer: { type: 'timer'; id: string }) => resetTimerToFactory(layer as TimerLayer),
  mergeTransformsForSave: true,
  audioNeeds: [],
  renderMode: 'sprite',
  catalog: {
    namePrefix: 'Timer',
    category: 'text',
    description: 'Elapsed / remaining time readout',
    keywords: ['clock', 'countdown', 'time'],
    icon: 'timer',
    appButton: 'add-layer-timer',
  },
} satisfies LayerDefinition<'timer'>

const specificDefinition = {
  type: 'specific' as const,
  label: SPECIFIC_LAYER_LABEL,
  paramKeys: SPECIFIC_LAYER_PARAM_KEYS,
  defaults: SPECIFIC_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) => createSpecificLayer(partial as Partial<SpecificLayer>),
  isAtFactoryDefaults: (layer: { type: 'specific' }) =>
    isSpecificAtFactoryDefaults(layer as SpecificLayer),
  matchesBaseline: (layer: { type: 'specific' }, baseline: { type: 'specific' }) =>
    specificLayersMatch(layer as SpecificLayer, baseline as SpecificLayer),
  resetToFactory: (layer: { type: 'specific'; id: string }) =>
    resetSpecificToFactory(layer as SpecificLayer),
  audioNeeds: ['fft', 'reactive'],
  renderMode: 'sprite',
} satisfies LayerDefinition<'specific'>

const colorDefinition = {
  type: 'color' as const,
  label: COLOR_LAYER_LABEL,
  paramKeys: COLOR_LAYER_PARAM_KEYS,
  defaults: COLOR_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) => createColorLayer(partial as Partial<ColorLayer>),
  isAtFactoryDefaults: (layer: { type: 'color' }) => isColorAtFactoryDefaults(layer as ColorLayer),
  matchesBaseline: (layer: { type: 'color' }, baseline: { type: 'color' }) =>
    colorLayersMatch(layer as ColorLayer, baseline as ColorLayer),
  resetToFactory: (layer: { type: 'color'; id: string }) => resetColorToFactory(layer as ColorLayer),
  mergeTransformsForSave: true,
  audioNeeds: [],
  renderMode: 'sprite',
  catalog: {
    namePrefix: 'Color',
    category: 'media',
    description: 'Solid fills, gradients, borders, and blur',
    keywords: ['fill', 'gradient', 'background'],
    icon: 'color',
    appButton: 'add-layer-color',
  },
} satisfies LayerDefinition<'color'>

const shapeDefinition = {
  type: 'shape' as const,
  label: SHAPE_LAYER_LABEL,
  paramKeys: SHAPE_LAYER_PARAM_KEYS,
  defaults: SHAPE_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) => createShapeLayer(partial as Partial<ShapeLayer>),
  isAtFactoryDefaults: (layer: { type: 'shape' }) => isShapeAtFactoryDefaults(layer as ShapeLayer),
  matchesBaseline: (layer: { type: 'shape' }, baseline: { type: 'shape' }) =>
    shapeLayersMatch(layer as ShapeLayer, baseline as ShapeLayer),
  resetToFactory: (layer: { type: 'shape'; id: string }) => resetShapeToFactory(layer as ShapeLayer),
  mergeTransformsForSave: true,
  audioNeeds: [],
  renderMode: 'sprite',
  catalog: {
    namePrefix: 'Shape',
    category: 'shapes',
    description: 'Rectangle, circle, star, and other vector shapes',
    keywords: [
      'shape',
      'rectangle',
      'circle',
      'ellipse',
      'triangle',
      'star',
      'hexagon',
      'line',
      'polygon',
    ],
    icon: 'shape',
    appButton: 'add-layer-shape',
  },
} satisfies LayerDefinition<'shape'>

const text3dDefinition = {
  type: 'text3d' as const,
  label: TEXT3D_LAYER_LABEL,
  paramKeys: TEXT3D_LAYER_PARAM_KEYS,
  defaults: TEXT3D_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) => createText3DLayer(partial as Partial<Text3DLayer>),
  isAtFactoryDefaults: (layer: { type: 'text3d' }) =>
    isText3DAtFactoryDefaults(layer as Text3DLayer),
  matchesBaseline: (layer: { type: 'text3d' }, baseline: { type: 'text3d' }) =>
    text3dLayersMatch(layer as Text3DLayer, baseline as Text3DLayer),
  resetToFactory: (layer: { type: 'text3d'; id: string }) =>
    resetText3DToFactory(layer as Text3DLayer),
  mergeTransformsForSave: true,
  audioNeeds: [],
  renderMode: 'custom',
  catalog: {
    category: '3d',
    description: 'Text, model, or code from 3D Studio',
    keywords: ['extrude', 'dimensional', 'title', '3d', 'model', 'gltf'],
    icon: 'text3d',
    appButton: 'add-layer-text3d',
  },
} satisfies LayerDefinition<'text3d'>

const object3dDefinition = {
  type: 'object3d' as const,
  label: OBJECT3D_LAYER_LABEL,
  paramKeys: OBJECT3D_LAYER_PARAM_KEYS,
  defaults: OBJECT3D_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createObject3DLayer(partial as Partial<Object3DLayer> & { templateId: string }),
  isAtFactoryDefaults: (layer: { type: 'object3d' }) =>
    isObject3DAtFactoryDefaults(layer as Object3DLayer),
  matchesBaseline: (layer: { type: 'object3d' }, baseline: { type: 'object3d' }) =>
    object3dLayersMatch(layer as Object3DLayer, baseline as Object3DLayer),
  resetToFactory: (layer: { type: 'object3d'; id: string }) =>
    resetObject3DToFactory(layer as Object3DLayer),
  mergeTransformsForSave: true,
  audioNeeds: ['reactive'],
  renderMode: 'custom',
  // Added via template picker, not the generic Add Layer grid
} satisfies LayerDefinition<'object3d'>

const shaderDefinition = {
  type: 'shader' as const,
  label: SHADER_LAYER_LABEL,
  paramKeys: SHADER_LAYER_PARAM_KEYS,
  defaults: SHADER_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createShaderLayer(partial as Partial<ShaderLayer> & { presetId: string }),
  isAtFactoryDefaults: (layer: { type: 'shader' }) => isShaderAtFactoryDefaults(layer as ShaderLayer),
  matchesBaseline: (layer: { type: 'shader' }, baseline: { type: 'shader' }) =>
    shaderLayersMatch(layer as ShaderLayer, baseline as ShaderLayer),
  resetToFactory: (layer: { type: 'shader'; id: string }) => resetShaderToFactory(layer as ShaderLayer),
  mergeTransformsForSave: true,
  audioNeeds: ['fft', 'reactive'],
  renderMode: 'custom',
  catalog: {
    category: 'effects',
    description: 'GLSL shader preset full-bleed effect',
    keywords: ['glsl', 'fx', 'shader', 'preset'],
    icon: 'shader',
    appButton: 'add-layer-shader',
  },
} satisfies LayerDefinition<'shader'>

const stereoTraceDefinition = {
  type: 'stereoTrace' as const,
  label: STEREO_TRACE_LAYER_LABEL,
  paramKeys: STEREO_TRACE_LAYER_PARAM_KEYS,
  defaults: STEREO_TRACE_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createStereoTraceLayer(partial as Partial<StereoTraceLayer>),
  isAtFactoryDefaults: (layer: { type: 'stereoTrace' }) =>
    isStereoTraceAtFactoryDefaults(layer as StereoTraceLayer),
  matchesBaseline: (layer: { type: 'stereoTrace' }, baseline: { type: 'stereoTrace' }) =>
    stereoTraceLayersMatch(layer as StereoTraceLayer, baseline as StereoTraceLayer),
  resetToFactory: (layer: { type: 'stereoTrace'; id: string }) =>
    resetStereoTraceToFactory(layer as StereoTraceLayer),
  mergeTransformsForSave: true,
  audioNeeds: ['stereo', 'waveform', 'reactive'],
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Stereo',
    category: 'spectrum',
    description: 'XY stereo oscilloscope trace',
    keywords: ['stereo', 'lissajous', 'xy', 'scope'],
    icon: 'stereoTrace',
    appButton: 'add-layer-stereo-trace',
  },
} satisfies LayerDefinition<'stereoTrace'>

const snowDefinition = {
  type: 'snow' as const,
  label: SNOW_LAYER_LABEL,
  paramKeys: SNOW_LAYER_PARAM_KEYS,
  defaults: SNOW_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createSnowLayer(partial as Partial<SnowLayer>),
  isAtFactoryDefaults: (layer: { type: 'snow' }) =>
    isSnowAtFactoryDefaults(layer as SnowLayer),
  matchesBaseline: (layer: { type: 'snow' }, baseline: { type: 'snow' }) =>
    snowLayersMatch(layer as SnowLayer, baseline as SnowLayer),
  resetToFactory: (layer: { type: 'snow'; id: string }) =>
    resetSnowToFactory(layer as SnowLayer),
  mergeTransformsForSave: true,
  audioNeeds: [],
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Snow',
    category: 'effects',
    description: 'Falling snow atmosphere with wind and glow',
    keywords: ['particles', 'winter', 'weather', 'flake'],
    icon: 'snow',
    appButton: 'add-layer-snow',
  },
} satisfies LayerDefinition<'snow'>

const discoLightsDefinition = {
  type: 'discoLights' as const,
  label: DISCO_LIGHTS_LAYER_LABEL,
  paramKeys: DISCO_LIGHTS_LAYER_PARAM_KEYS,
  defaults: DISCO_LIGHTS_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createDiscoLightsLayer(partial as Partial<DiscoLightsLayer>),
  isAtFactoryDefaults: (layer: { type: 'discoLights' }) =>
    isDiscoLightsAtFactoryDefaults(layer as DiscoLightsLayer),
  matchesBaseline: (layer: { type: 'discoLights' }, baseline: { type: 'discoLights' }) =>
    discoLightsLayersMatch(layer as DiscoLightsLayer, baseline as DiscoLightsLayer),
  resetToFactory: (layer: { type: 'discoLights'; id: string }) =>
    resetDiscoLightsToFactory(layer as DiscoLightsLayer),
  mergeTransformsForSave: true,
  audioNeeds: ['reactive'] as const,
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Disco',
    category: 'effects',
    description: 'Sweeping club beams that change color on the beat',
    keywords: ['disco', 'lights', 'club', 'party', 'beams', 'spotlight', 'laser'],
    icon: 'discoLights',
    appButton: 'add-layer-disco-lights',
  },
} satisfies LayerDefinition<'discoLights'>

const mistDefinition = {
  type: 'mist' as const,
  label: MIST_LAYER_LABEL,
  paramKeys: MIST_LAYER_PARAM_KEYS,
  defaults: MIST_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createMistLayer(partial as Partial<MistLayer>),
  isAtFactoryDefaults: (layer: { type: 'mist' }) =>
    isMistAtFactoryDefaults(layer as MistLayer),
  matchesBaseline: (layer: { type: 'mist' }, baseline: { type: 'mist' }) =>
    mistLayersMatch(layer as MistLayer, baseline as MistLayer),
  resetToFactory: (layer: { type: 'mist'; id: string }) =>
    resetMistToFactory(layer as MistLayer),
  mergeTransformsForSave: true,
  audioNeeds: [],
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Mist',
    category: 'effects',
    description: 'Drifting fog and low-lying haze',
    keywords: ['fog', 'haze', 'smoke', 'cloud', 'atmosphere', 'weather'],
    icon: 'mist',
    appButton: 'add-layer-mist',
  },
} satisfies LayerDefinition<'mist'>

const mist3dDefinition = {
  type: 'mist3d' as const,
  label: MIST3D_LAYER_LABEL,
  paramKeys: MIST3D_LAYER_PARAM_KEYS,
  defaults: MIST3D_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createMist3DLayer(partial as Partial<Mist3DLayer>),
  isAtFactoryDefaults: (layer: { type: 'mist3d' }) =>
    isMist3DAtFactoryDefaults(layer as Mist3DLayer),
  matchesBaseline: (layer: { type: 'mist3d' }, baseline: { type: 'mist3d' }) =>
    mist3dLayersMatch(layer as Mist3DLayer, baseline as Mist3DLayer),
  resetToFactory: (layer: { type: 'mist3d'; id: string }) =>
    resetMist3DToFactory(layer as Mist3DLayer),
  mergeTransformsForSave: true,
  audioNeeds: [],
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Mist 3D',
    category: '3d',
    description: 'Fly through volumetric fog rendered in three.js',
    keywords: ['fog', 'haze', 'smoke', 'cloud', 'volumetric', 'atmosphere', '3d', 'three'],
    icon: 'mist3d',
    appButton: 'add-layer-mist3d',
  },
} satisfies LayerDefinition<'mist3d'>

const lights3dDefinition = {
  type: 'lights3d' as const,
  label: LIGHTS3D_LAYER_LABEL,
  paramKeys: LIGHTS3D_LAYER_PARAM_KEYS,
  defaults: LIGHTS3D_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createLights3DLayer(partial as Partial<Lights3DLayer>),
  isAtFactoryDefaults: (layer: { type: 'lights3d' }) =>
    isLights3DAtFactoryDefaults(layer as Lights3DLayer),
  matchesBaseline: (layer: { type: 'lights3d' }, baseline: { type: 'lights3d' }) =>
    lights3dLayersMatch(layer as Lights3DLayer, baseline as Lights3DLayer),
  resetToFactory: (layer: { type: 'lights3d'; id: string }) =>
    resetLights3DToFactory(layer as Lights3DLayer),
  mergeTransformsForSave: true,
  audioNeeds: [],
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Lights',
    category: '3d',
    description: 'Stage lit by three.js ambient, hemisphere, directional, point, spot or rect area lights',
    keywords: ['light', 'lights', 'spotlight', 'lamp', 'stage', 'ambient', 'point', 'spot', 'area', '3d', 'three'],
    icon: 'lights3d',
    appButton: 'add-layer-lights3d',
  },
} satisfies LayerDefinition<'lights3d'>

const starsDefinition = {
  type: 'stars' as const,
  label: STARS_LAYER_LABEL,
  paramKeys: STARS_LAYER_PARAM_KEYS,
  defaults: STARS_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createStarsLayer(partial as Partial<StarsLayer>),
  isAtFactoryDefaults: (layer: { type: 'stars' }) =>
    isStarsAtFactoryDefaults(layer as StarsLayer),
  matchesBaseline: (layer: { type: 'stars' }, baseline: { type: 'stars' }) =>
    starsLayersMatch(layer as StarsLayer, baseline as StarsLayer),
  resetToFactory: (layer: { type: 'stars'; id: string }) =>
    resetStarsToFactory(layer as StarsLayer),
  mergeTransformsForSave: true,
  audioNeeds: ['reactive'] as const,
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Stars',
    category: 'effects',
    description: 'Parallax night sky that breathes with the track',
    keywords: ['stars', 'space', 'starfield', 'warp', 'parallax', 'cosmos'],
    icon: 'stars',
    appButton: 'add-layer-stars',
  },
} satisfies LayerDefinition<'stars'>

const spectrogramDefinition = {
  type: 'spectrogram' as const,
  label: SPECTROGRAM_LAYER_LABEL,
  paramKeys: SPECTROGRAM_LAYER_PARAM_KEYS,
  defaults: SPECTROGRAM_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createSpectrogramLayer(partial as Partial<SpectrogramLayer>),
  isAtFactoryDefaults: (layer: { type: 'spectrogram' }) =>
    isSpectrogramAtFactoryDefaults(layer as SpectrogramLayer),
  matchesBaseline: (layer: { type: 'spectrogram' }, baseline: { type: 'spectrogram' }) =>
    spectrogramLayersMatch(layer as SpectrogramLayer, baseline as SpectrogramLayer),
  resetToFactory: (layer: { type: 'spectrogram'; id: string }) =>
    resetSpectrogramToFactory(layer as SpectrogramLayer),
  mergeTransformsForSave: true,
  audioNeeds: ['fft', 'reactive'],
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Spectrogram',
    category: 'spectrum',
    description: 'Scrolling time × frequency heatmap of the track',
    keywords: ['spectrogram', 'waterfall', 'heatmap', 'fft', 'frequency', 'sonogram'],
    icon: 'spectrogram',
    appButton: 'add-layer-spectrogram',
  },
} satisfies LayerDefinition<'spectrogram'>

const cassetteDefinition = {
  type: 'cassette' as const,
  label: CASSETTE_LAYER_LABEL,
  paramKeys: CASSETTE_LAYER_PARAM_KEYS,
  defaults: CASSETTE_LAYER_DEFAULTS as unknown as Record<string, unknown>,
  create: (partial?: Record<string, unknown>) =>
    createCassetteLayer(partial as Partial<CassetteLayer>),
  isAtFactoryDefaults: (layer: { type: 'cassette' }) =>
    isCassetteAtFactoryDefaults(layer as CassetteLayer),
  matchesBaseline: (layer: { type: 'cassette' }, baseline: { type: 'cassette' }) =>
    cassetteLayersMatch(layer as CassetteLayer, baseline as CassetteLayer),
  resetToFactory: (layer: { type: 'cassette'; id: string }) =>
    resetCassetteToFactory(layer as CassetteLayer),
  mergeTransformsForSave: true,
  audioNeeds: ['reactive'] as const,
  renderMode: 'custom',
  catalog: {
    namePrefix: 'Cassette',
    category: 'effects',
    description: 'Retro cassette tape that bobs with the track',
    keywords: ['cassette', 'tape', 'retro', 'audio', 'walkman'],
    icon: 'cassette',
    appButton: 'add-layer-cassette',
  },
} satisfies LayerDefinition<'cassette'>

export const LAYER_DEFINITIONS = {
  waveform: waveformDefinition,
  stereoTrace: stereoTraceDefinition,
  snow: snowDefinition,
  discoLights: discoLightsDefinition,
  mist: mistDefinition,
  mist3d: mist3dDefinition,
  lights3d: lights3dDefinition,
  stars: starsDefinition,
  spectrogram: spectrogramDefinition,
  cassette: cassetteDefinition,
  circularBars: circularBarsDefinition,
  image: imageDefinition,
  video: videoDefinition,
  text: textDefinition,
  timer: timerDefinition,
  specific: specificDefinition,
  color: colorDefinition,
  shape: shapeDefinition,
  text3d: text3dDefinition,
  object3d: object3dDefinition,
  shader: shaderDefinition,
} as const

export type RegisteredLayerType = keyof typeof LAYER_DEFINITIONS

export function getLayerDefinition(type: LayerType): LayerDefinition | undefined {
  return (LAYER_DEFINITIONS as Record<string, LayerDefinition>)[type]
}

export function createRegisteredLayer(
  type: RegisteredLayerType,
  partial?: Record<string, unknown>,
) {
  return LAYER_DEFINITIONS[type].create(partial)
}

export function resolveLayerAudioNeeds(type: LayerType): readonly LayerAudioNeed[] {
  return getLayerDefinition(type)?.audioNeeds ?? []
}

export function getProjectAudioNeeds(
  layers: ReadonlyArray<{ type: string; visible?: boolean }>,
) {
  return collectProjectAudioNeeds(layers, resolveLayerAudioNeeds)
}

export function projectLayersNeedStereo(
  layers: ReadonlyArray<{ type: string; visible?: boolean }>,
) {
  return projectNeedsStereo(layers, resolveLayerAudioNeeds)
}

export function projectLayersNeedReactive(
  layers: ReadonlyArray<{ type: string; visible?: boolean }>,
) {
  return projectNeedsReactive(layers, resolveLayerAudioNeeds)
}

/** Catalog entries shown in Add Layer (excludes template-picker types). */
export function listAddableLayerCatalog() {
  return (Object.values(LAYER_DEFINITIONS) as LayerDefinition[])
    .filter((def) => def.catalog)
    .map((def) => ({
      type: def.type,
      label: def.label,
      catalog: def.catalog!,
    }))
}