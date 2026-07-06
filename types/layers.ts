import type { LayerParamModulations } from '~/types/layerParamModulation'
import type { SpecificLayer } from '~/types/specificLayer'
import type { CircularSpectrumStyle } from '~/types/visualizer'
import { clampSpectrumBandPass } from '~/utils/frequencySpectrum'

export type { SpecificLayer } from '~/types/specificLayer'

export type LayerType = 'image' | 'text' | 'timer' | 'specific' | 'circularBars' | 'color'

export type ColorFillType = 'solid' | 'linearGradient' | 'radialGradient'

/** Live audio signals that can drive layer motion. */
export type LayerAudioDrive =
  | 'kick'
  | 'bass'
  | 'mids'
  | 'treble'
  | 'snare'
  | 'hihat'
  | 'beat'
  | 'volume'
  | 'transient'
  | 'vocals'
  | 'energy'
  | 'mood'

/** Transform properties that can be animated from audio. */
export type LayerAnimProperty = 'scale' | 'position' | 'rotation' | 'opacity'

export interface LayerAudioAnimation {
  scale?: LayerAudioDrive[]
  position?: LayerAudioDrive[]
  rotation?: LayerAudioDrive[]
  opacity?: LayerAudioDrive[]
}

export const LAYER_ANIM_PROPERTIES: LayerAnimProperty[] = [
  'scale',
  'position',
  'rotation',
  'opacity',
]

export const LAYER_AUDIO_DRIVE_LABELS: Record<LayerAudioDrive, string> = {
  kick: 'Kick',
  bass: 'Bass',
  mids: 'Mids',
  treble: 'Treble',
  snare: 'Snare',
  hihat: 'Hi-hat',
  beat: 'Beat',
  volume: 'Volume',
  transient: 'Transient',
  vocals: 'Vocals',
  energy: 'Energy',
  mood: 'Mood',
}

export const LAYER_ANIM_PROPERTY_LABELS: Record<LayerAnimProperty, string> = {
  scale: 'Scale',
  position: 'Position',
  rotation: 'Rotation',
  opacity: 'Opacity',
}

/** Drives offered in the panel per layer type. */
export const LAYER_AUDIO_DRIVES_BY_TYPE: Record<LayerType, LayerAudioDrive[]> = {
  image: ['kick', 'bass', 'mids', 'treble', 'snare', 'hihat', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  text: ['kick', 'bass', 'mids', 'treble', 'snare', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  timer: ['kick', 'bass', 'mids', 'treble', 'snare', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  specific: ['kick', 'bass', 'mids', 'treble', 'snare', 'hihat', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  circularBars: ['kick', 'bass', 'mids', 'treble', 'snare', 'hihat', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  color: ['kick', 'bass', 'mids', 'treble', 'snare', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
}

/** No drives selected — user opts in per property. */
const EMPTY_LAYER_ANIMATION_DEFAULTS: Record<LayerAnimProperty, LayerAudioDrive[]> = {
  scale: [],
  position: [],
  rotation: [],
  opacity: [],
}

export const IMAGE_LAYER_ANIMATION_DEFAULTS = {
  scale: [...EMPTY_LAYER_ANIMATION_DEFAULTS.scale],
  position: [...EMPTY_LAYER_ANIMATION_DEFAULTS.position],
  rotation: [...EMPTY_LAYER_ANIMATION_DEFAULTS.rotation],
  opacity: [...EMPTY_LAYER_ANIMATION_DEFAULTS.opacity],
}

export const TEXT_LAYER_ANIMATION_DEFAULTS = {
  scale: [...EMPTY_LAYER_ANIMATION_DEFAULTS.scale],
  position: [...EMPTY_LAYER_ANIMATION_DEFAULTS.position],
  rotation: [...EMPTY_LAYER_ANIMATION_DEFAULTS.rotation],
  opacity: [...EMPTY_LAYER_ANIMATION_DEFAULTS.opacity],
}

export const TIMER_LAYER_ANIMATION_DEFAULTS = TEXT_LAYER_ANIMATION_DEFAULTS

export type ImageFitMode = 'contain' | 'cover'

export type TextAlign = 'left' | 'center' | 'right'

export const BASE_LAYER_DEFAULTS = {
  locked: false,
} as const

export interface BaseLayer {
  id: string
  name: string
  type: LayerType
  visible: boolean
  opacity: number
  /** When true, the layer cannot be moved or scaled via canvas drag. */
  locked: boolean
  /** @deprecated Use `paramModulations` per parameter. Kept for older projects. */
  audioAnimation?: LayerAudioAnimation
  /** Per-parameter audio + timeline animation (see layer settings on each control). */
  paramModulations?: LayerParamModulations
}

export interface StyledTextLayerFields {
  color: string
  fontSize: number
  fontFamily: string
  fontWeight: string
  textAlign: TextAlign
  scale: number
  offsetX: number
  offsetY: number
  rotation: number
}

export interface ImageLayer extends BaseLayer {
  type: 'image'
  imageUrl: string | null
  /** How the image fills the canvas. */
  fit: ImageFitMode
  /** Size multiplier when fit is contain; zoom when fit is cover. */
  scale: number
  /** Horizontal offset from center (-1 … 1). */
  offsetX: number
  /** Vertical offset from center (-1 … 1). */
  offsetY: number
  /** Rotation in degrees. */
  rotation: number
  flipH: boolean
  flipV: boolean
  /** Multiply tint (#ffffff = no tint). */
  tint: string
  /** Film grain intensity (0 = off, 0.01–0.20 = 1%–20%). */
  filmGrain: number
  /** Glitch / RGB-split intensity (0 = off, 0.01 = 1%). */
  glitch: number
}

export interface TextLayer extends BaseLayer, StyledTextLayerFields {
  type: 'text'
  text: string
}

export interface TimerLayer extends BaseLayer, StyledTextLayerFields {
  type: 'timer'
  /** Shown when no track time is available (preview / idle). */
  placeholder: string
}

/** Solid color, gradient, or styled shape layer for backgrounds and overlays. */
export interface ColorLayer extends BaseLayer {
  type: 'color'
  fillType: ColorFillType
  solidColor: string
  gradientStartColor: string
  gradientEndColor: string
  /** Linear gradient angle in degrees (0 = left to right). */
  gradientAngle: number
  /** Width as a fraction of the canvas (0.05–1). */
  width: number
  /** Height as a fraction of the canvas (0.05–1). */
  height: number
  borderWidth: number
  borderColor: string
  /** Corner radius in pixels. */
  borderRadius: number
  /** Gaussian blur radius in pixels (0 = off). */
  blur: number
  shadowEnabled: boolean
  shadowBlur: number
  shadowColor: string
  shadowOffsetX: number
  shadowOffsetY: number
  scale: number
  offsetX: number
  offsetY: number
  rotation: number
}

/** Radial FFT bars — White Snow–style neumorphic circular spectrum as a compositor layer. */
export interface CircularBarsLayer extends BaseLayer {
  type: 'circularBars'
  innerRadius: number
  maxBarLength: number
  barCount: number
  ringCount: number
  barWidth: number
  /** Whole ring rotation speed in degrees per second. */
  rotationSpeed: number
  style: CircularSpectrumStyle
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
  /** High-pass cutoff (Hz) — bars only react to frequencies above this. */
  highPassHz: number
  /** Low-pass cutoff (Hz) — bars only react to frequencies below this. */
  lowPassHz: number
  /** Inner / start of bar color gradient (glow) or bar tint (neumorphic). */
  primaryColor: string
  /** Outer / end of bar color gradient (glow). */
  secondaryColor: string
}

export type VisualizerLayer =
  | ImageLayer
  | TextLayer
  | TimerLayer
  | SpecificLayer
  | CircularBarsLayer
  | ColorLayer

export type TextLikeLayer = TextLayer | TimerLayer

export const LAYER_TYPE_LABELS: Record<LayerType, string> = {
  image: 'Image',
  text: 'Text',
  timer: 'Timer',
  specific: 'Effect',
  circularBars: 'Circular bars',
  color: 'Color',
}

export const IMAGE_FIT_LABELS: Record<ImageFitMode, string> = {
  contain: 'Fit inside',
  cover: 'Cover canvas',
}

/** Max characters visible in the layer list title field. */
export const LAYER_NAME_DISPLAY_MAX_LENGTH = 8

/** Max characters stored for layer titles. */
export const LAYER_NAME_MAX_LENGTH = 64

export function limitLayerNameLength(name: string): string {
  return name.slice(0, LAYER_NAME_MAX_LENGTH)
}

export function clampLayerName(name: string): string {
  return name.trim().slice(0, LAYER_NAME_MAX_LENGTH)
}

/** Default values for image layer controls (reset targets). */
export const IMAGE_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Image',
  visible: true,
  opacity: 1,
  fit: 'contain' as ImageFitMode,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  tint: '#ffffff',
  filmGrain: 0,
  glitch: 0,
} as const

export const TEXT_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Text',
  visible: true,
  opacity: 1,
  text: 'Your text',
  color: '#ffffff',
  fontSize: 40,
  fontFamily: 'Inter, system-ui, sans-serif',
  fontWeight: '600',
  textAlign: 'center' as TextAlign,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
} as const

function resolveFit(partial?: Partial<ImageLayer>): ImageFitMode {
  if (partial?.fit) return partial.fit
  if (partial && 'fullScreen' in partial && (partial as { fullScreen?: boolean }).fullScreen) {
    return 'cover'
  }
  return 'contain'
}

/** Circular bars layers only support bar styles — not procedural concentric rings. */
export function normalizeCircularBarsStyle(
  style?: CircularSpectrumStyle,
): Exclude<CircularSpectrumStyle, 'concentric'> {
  return style === 'neumorphic' ? 'neumorphic' : 'glow'
}

/** 0 = off; active grain is clamped to 1%–20%. */
export function normalizeFilmGrain(value: number | undefined, fallback: number): number {
  const v = value ?? fallback
  if (v <= 0) return 0
  return Math.min(0.20, Math.max(0.01, v))
}

export const TIMER_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Timer',
  visible: true,
  opacity: 1,
  placeholder: '0:00',
  color: '#ffffff',
  fontSize: 40,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontWeight: '500',
  textAlign: 'center' as TextAlign,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
} as const

export const COLOR_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Color',
  visible: true,
  opacity: 1,
  fillType: 'linearGradient' as ColorFillType,
  solidColor: '#6366f1',
  gradientStartColor: '#6366f1',
  gradientEndColor: '#ec4899',
  gradientAngle: 135,
  width: 1,
  height: 1,
  borderWidth: 0,
  borderColor: '#ffffff',
  borderRadius: 0,
  blur: 0,
  shadowEnabled: false,
  shadowBlur: 16,
  shadowColor: '#00000066',
  shadowOffsetX: 0,
  shadowOffsetY: 8,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
} as const

/** Defaults for newly inserted circular bars layers (glow reads well on light backgrounds). */
export const CIRCULAR_BARS_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Bars',
  visible: true,
  opacity: 0.92,
  innerRadius: 0.36,
  maxBarLength: 0.11,
  barCount: 80,
  ringCount: 1,
  barWidth: 2.8,
  rotationSpeed: 4,
  style: 'glow' as CircularSpectrumStyle,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
  highPassHz: 20,
  lowPassHz: 16_000,
  primaryColor: '#ff2d95',
  secondaryColor: '#4d9fff',
} as const

export function createImageLayer(partial?: Partial<ImageLayer>): ImageLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? IMAGE_LAYER_DEFAULTS.name),
    type: 'image',
    visible: partial?.visible ?? IMAGE_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? IMAGE_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? IMAGE_LAYER_DEFAULTS.locked,
    imageUrl: partial?.imageUrl ?? null,
    fit: resolveFit(partial),
    scale: partial?.scale ?? IMAGE_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? IMAGE_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? IMAGE_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? IMAGE_LAYER_DEFAULTS.rotation,
    flipH: partial?.flipH ?? IMAGE_LAYER_DEFAULTS.flipH,
    flipV: partial?.flipV ?? IMAGE_LAYER_DEFAULTS.flipV,
    tint: partial?.tint ?? IMAGE_LAYER_DEFAULTS.tint,
    filmGrain: normalizeFilmGrain(partial?.filmGrain, IMAGE_LAYER_DEFAULTS.filmGrain),
    glitch: Math.min(0.01, Math.max(0, partial?.glitch ?? IMAGE_LAYER_DEFAULTS.glitch)),
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [...IMAGE_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...IMAGE_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...IMAGE_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...IMAGE_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  }
}

export function createTextLayer(partial?: Partial<TextLayer>): TextLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? TEXT_LAYER_DEFAULTS.name),
    type: 'text',
    visible: partial?.visible ?? TEXT_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? TEXT_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? TEXT_LAYER_DEFAULTS.locked,
    text: partial?.text ?? TEXT_LAYER_DEFAULTS.text,
    color: partial?.color ?? TEXT_LAYER_DEFAULTS.color,
    fontSize: partial?.fontSize ?? TEXT_LAYER_DEFAULTS.fontSize,
    fontFamily: partial?.fontFamily ?? TEXT_LAYER_DEFAULTS.fontFamily,
    fontWeight: partial?.fontWeight ?? TEXT_LAYER_DEFAULTS.fontWeight,
    textAlign: partial?.textAlign ?? TEXT_LAYER_DEFAULTS.textAlign,
    scale: partial?.scale ?? TEXT_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? TEXT_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? TEXT_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? TEXT_LAYER_DEFAULTS.rotation,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [...TEXT_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...TEXT_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...TEXT_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...TEXT_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  }
}

export function createTimerLayer(partial?: Partial<TimerLayer>): TimerLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? TIMER_LAYER_DEFAULTS.name),
    type: 'timer',
    visible: partial?.visible ?? TIMER_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? TIMER_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? TIMER_LAYER_DEFAULTS.locked,
    placeholder: partial?.placeholder ?? TIMER_LAYER_DEFAULTS.placeholder,
    color: partial?.color ?? TIMER_LAYER_DEFAULTS.color,
    fontSize: partial?.fontSize ?? TIMER_LAYER_DEFAULTS.fontSize,
    fontFamily: partial?.fontFamily ?? TIMER_LAYER_DEFAULTS.fontFamily,
    fontWeight: partial?.fontWeight ?? TIMER_LAYER_DEFAULTS.fontWeight,
    textAlign: partial?.textAlign ?? TIMER_LAYER_DEFAULTS.textAlign,
    scale: partial?.scale ?? TIMER_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? TIMER_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? TIMER_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? TIMER_LAYER_DEFAULTS.rotation,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [...TIMER_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...TIMER_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...TIMER_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...TIMER_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  }
}

export function createColorLayer(partial?: Partial<ColorLayer>): ColorLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? COLOR_LAYER_DEFAULTS.name),
    type: 'color',
    visible: partial?.visible ?? COLOR_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? COLOR_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? COLOR_LAYER_DEFAULTS.locked,
    fillType: partial?.fillType ?? COLOR_LAYER_DEFAULTS.fillType,
    solidColor: partial?.solidColor ?? COLOR_LAYER_DEFAULTS.solidColor,
    gradientStartColor: partial?.gradientStartColor ?? COLOR_LAYER_DEFAULTS.gradientStartColor,
    gradientEndColor: partial?.gradientEndColor ?? COLOR_LAYER_DEFAULTS.gradientEndColor,
    gradientAngle: partial?.gradientAngle ?? COLOR_LAYER_DEFAULTS.gradientAngle,
    width: partial?.width ?? COLOR_LAYER_DEFAULTS.width,
    height: partial?.height ?? COLOR_LAYER_DEFAULTS.height,
    borderWidth: partial?.borderWidth ?? COLOR_LAYER_DEFAULTS.borderWidth,
    borderColor: partial?.borderColor ?? COLOR_LAYER_DEFAULTS.borderColor,
    borderRadius: partial?.borderRadius ?? COLOR_LAYER_DEFAULTS.borderRadius,
    blur: partial?.blur ?? COLOR_LAYER_DEFAULTS.blur,
    shadowEnabled: partial?.shadowEnabled ?? COLOR_LAYER_DEFAULTS.shadowEnabled,
    shadowBlur: partial?.shadowBlur ?? COLOR_LAYER_DEFAULTS.shadowBlur,
    shadowColor: partial?.shadowColor ?? COLOR_LAYER_DEFAULTS.shadowColor,
    shadowOffsetX: partial?.shadowOffsetX ?? COLOR_LAYER_DEFAULTS.shadowOffsetX,
    shadowOffsetY: partial?.shadowOffsetY ?? COLOR_LAYER_DEFAULTS.shadowOffsetY,
    scale: partial?.scale ?? COLOR_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? COLOR_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? COLOR_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? COLOR_LAYER_DEFAULTS.rotation,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [],
      position: [],
      rotation: [],
      opacity: [],
    },
  }
}

export function createCircularBarsLayer(partial?: Partial<CircularBarsLayer>): CircularBarsLayer {
  const bandPass = clampSpectrumBandPass(
    partial?.highPassHz ?? CIRCULAR_BARS_LAYER_DEFAULTS.highPassHz,
    partial?.lowPassHz ?? CIRCULAR_BARS_LAYER_DEFAULTS.lowPassHz,
  )

  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? CIRCULAR_BARS_LAYER_DEFAULTS.name),
    type: 'circularBars',
    visible: partial?.visible ?? CIRCULAR_BARS_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? CIRCULAR_BARS_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? CIRCULAR_BARS_LAYER_DEFAULTS.locked,
    innerRadius: partial?.innerRadius ?? CIRCULAR_BARS_LAYER_DEFAULTS.innerRadius,
    maxBarLength: partial?.maxBarLength ?? CIRCULAR_BARS_LAYER_DEFAULTS.maxBarLength,
    barCount: partial?.barCount ?? CIRCULAR_BARS_LAYER_DEFAULTS.barCount,
    ringCount: partial?.ringCount ?? CIRCULAR_BARS_LAYER_DEFAULTS.ringCount,
    barWidth: partial?.barWidth ?? CIRCULAR_BARS_LAYER_DEFAULTS.barWidth,
    rotationSpeed: partial?.rotationSpeed ?? CIRCULAR_BARS_LAYER_DEFAULTS.rotationSpeed,
    style: normalizeCircularBarsStyle(partial?.style ?? CIRCULAR_BARS_LAYER_DEFAULTS.style),
    offsetX: partial?.offsetX ?? CIRCULAR_BARS_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? CIRCULAR_BARS_LAYER_DEFAULTS.offsetY,
    scale: partial?.scale ?? CIRCULAR_BARS_LAYER_DEFAULTS.scale,
    rotation: partial?.rotation ?? CIRCULAR_BARS_LAYER_DEFAULTS.rotation,
    highPassHz: bandPass.highPassHz,
    lowPassHz: bandPass.lowPassHz,
    primaryColor: partial?.primaryColor ?? CIRCULAR_BARS_LAYER_DEFAULTS.primaryColor,
    secondaryColor: partial?.secondaryColor ?? CIRCULAR_BARS_LAYER_DEFAULTS.secondaryColor,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [],
      position: [],
      rotation: [],
      opacity: [],
    },
  }
}

/** Read fit from layers saved before `fit` replaced `fullScreen`. */
export function imageLayerFit(layer: ImageLayer): ImageFitMode {
  if (layer.fit) return layer.fit
  const legacy = layer as ImageLayer & { fullScreen?: boolean }
  return legacy.fullScreen ? 'cover' : 'contain'
}

export function textLayerContentKey(layer: TextLayer): string {
  return [
    layer.text,
    layer.color,
    layer.fontFamily,
    layer.fontWeight,
    layer.textAlign,
  ].join('|')
}

export function timerLayerStyleKey(layer: TimerLayer): string {
  return [
    layer.color,
    layer.fontFamily,
    layer.fontWeight,
    layer.textAlign,
    layer.placeholder,
  ].join('|')
}

export function timerLayerContentKey(layer: TimerLayer, trackSeconds: number): string {
  return `${timerLayerStyleKey(layer)}|${Math.max(0, Math.floor(trackSeconds))}`
}
