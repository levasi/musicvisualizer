import type { LayerParamModulations } from '~/types/layerParamModulation'
import type { SpecificLayer } from '~/types/specificLayer'
import type { CircularSpectrumStyle } from '~/types/visualizer'
import { clampSpectrumBandPass } from '~/utils/frequencySpectrum'

export type { SpecificLayer } from '~/types/specificLayer'

export type LayerType =
  | 'image'
  | 'video'
  | 'text'
  | 'timer'
  | 'specific'
  | 'circularBars'
  | 'color'
  | 'shape'
  | 'text3d'
  | 'object3d'
  | 'shader'

export type ColorFillType = 'solid' | 'linearGradient' | 'radialGradient'

export type ShapeKind =
  | 'rectangle'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'star'
  | 'hexagon'
  | 'line'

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
  video: ['kick', 'bass', 'mids', 'treble', 'snare', 'hihat', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  text: ['kick', 'bass', 'mids', 'treble', 'snare', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  timer: ['kick', 'bass', 'mids', 'treble', 'snare', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  specific: ['kick', 'bass', 'mids', 'treble', 'snare', 'hihat', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  circularBars: ['kick', 'bass', 'mids', 'treble', 'snare', 'hihat', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  color: ['kick', 'bass', 'mids', 'treble', 'snare', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  shape: ['kick', 'bass', 'mids', 'treble', 'snare', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  text3d: ['kick', 'bass', 'mids', 'treble', 'snare', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  object3d: ['kick', 'bass', 'mids', 'treble', 'snare', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
  shader: ['kick', 'bass', 'mids', 'treble', 'snare', 'hihat', 'beat', 'volume', 'transient', 'vocals', 'energy', 'mood'],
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

export const VIDEO_LAYER_ANIMATION_DEFAULTS = IMAGE_LAYER_ANIMATION_DEFAULTS

export const TEXT_LAYER_ANIMATION_DEFAULTS = {
  scale: [...EMPTY_LAYER_ANIMATION_DEFAULTS.scale],
  position: [...EMPTY_LAYER_ANIMATION_DEFAULTS.position],
  rotation: [...EMPTY_LAYER_ANIMATION_DEFAULTS.rotation],
  opacity: [...EMPTY_LAYER_ANIMATION_DEFAULTS.opacity],
}

export const TIMER_LAYER_ANIMATION_DEFAULTS = TEXT_LAYER_ANIMATION_DEFAULTS

export type ImageFitMode = 'contain' | 'cover'

export type TextAlign = 'left' | 'center' | 'right'

export type TextFontStyle = 'normal' | 'italic'

export type TextTransform = 'none' | 'uppercase' | 'lowercase' | 'capitalize'

export const TEXT_TRANSFORM_LABELS: Record<TextTransform, string> = {
  none: 'None',
  uppercase: 'UPPERCASE',
  lowercase: 'lowercase',
  capitalize: 'Capitalize',
}

export const BASE_LAYER_DEFAULTS = {
  locked: false,
  scaleX: 1,
  scaleY: 1,
} as const

/** Non-uniform axis scale from side-handle drags (defaults to 1). */
export function resolveLayerAxisScale(
  partial?: Partial<Pick<BaseLayer, 'scaleX' | 'scaleY'>> | null,
): { scaleX: number; scaleY: number } {
  const scaleX = Number(partial?.scaleX)
  const scaleY = Number(partial?.scaleY)
  return {
    scaleX: Number.isFinite(scaleX) ? scaleX : BASE_LAYER_DEFAULTS.scaleX,
    scaleY: Number.isFinite(scaleY) ? scaleY : BASE_LAYER_DEFAULTS.scaleY,
  }
}

export interface BaseLayer {
  id: string
  name: string
  type: LayerType
  visible: boolean
  opacity: number
  /** When true, the layer cannot be moved or scaled via canvas drag. */
  locked: boolean
  /** Non-uniform horizontal scale from side handles (1 = none). */
  scaleX?: number
  /** Non-uniform vertical scale from side handles (1 = none). */
  scaleY?: number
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
  fontStyle: TextFontStyle
  /** Extra space between characters, in the same units as `fontSize`. */
  letterSpacing: number
  /** Row-to-row spacing multiplier for multi-line text. */
  lineHeight: number
  textTransform: TextTransform
  textAlign: TextAlign
  /** Outline width around glyphs, in the same units as `fontSize` (0 = off). */
  strokeWidth: number
  strokeColor: string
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

export interface VideoLayer extends BaseLayer {
  type: 'video'
  videoUrl: string | null
  /** How the video fills the canvas. */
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
  /** Mute video audio (recommended — track audio is separate). */
  muted: boolean
  /** Loop when the clip ends. */
  loop: boolean
  /** Seek / play in sync with the loaded track time. */
  syncToAudio: boolean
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

/** Geometric primitive drawn to a canvas texture and composited like color layers. */
export interface ShapeLayer extends BaseLayer {
  type: 'shape'
  shape: ShapeKind
  fillColor: string
  strokeColor: string
  strokeWidth: number
  /** Width as a fraction of the canvas (0.05–1). */
  width: number
  /** Height as a fraction of the canvas (0.05–1). Ignored for circle (uses width). */
  height: number
  /** Corner radius in pixels — rectangle only. */
  cornerRadius: number
  /** Point count — star only (3–12). */
  starPoints: number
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

export type Text3DShadingStyle = 'flat' | 'soft' | 'glossy'
export type Text3DFontWeight = 'regular' | 'bold'

/** Extruded, lit 3D text rendered with Three.js and composited as a layer. @deprecated Prefer `Object3DLayer`. */
export interface Text3DLayer extends BaseLayer {
  type: 'text3d'
  text: string
  /** Key into the bundled 3D font set (see `utils/text3dFonts.ts`). */
  fontId: string
  fontWeight: Text3DFontWeight

  /** Extrusion thickness in geometry units. */
  extrudeDepth: number
  bevelEnabled: boolean
  bevelSize: number
  bevelSegments: number
  /** Glyph curve smoothness (higher = smoother, more expensive). */
  curveSegments: number

  offsetX: number
  offsetY: number
  scale: number
  rotationX: number
  rotationY: number
  rotationZ: number

  color: string
  shadingStyle: Text3DShadingStyle
  emissiveColor: string
  emissiveIntensity: number

  /** 0–1, controls camera field of view / how dramatic depth and rotation look. */
  perspectiveStrength: number
}

/** Unified Three.js layer backed by an admin 3D Studio template. */
export interface Object3DLayer extends BaseLayer {
  type: 'object3d'
  /** Id of the `Object3DTemplate` this layer renders. */
  templateId: string
  /** Current option values keyed by option def name. */
  optionValues: Record<string, number | string | boolean>
  /** Instance text when the template source is `text`. */
  text?: string
  offsetX: number
  offsetY: number
  scale: number
  rotationX: number
  rotationY: number
  rotationZ: number
}

export interface ShaderUniformDrive {
  /** Spectrum band id from the frequency graph, or a legacy `LayerAudioDrive` id. */
  drive: string
  /** Added to the uniform's base value each frame, scaled by this amount and by (settings.intensity * audio.intensity). Same units as the uniform itself. */
  amount: number
}

/** A user-authored GLSL shader (see admin shader library) applied as a full-frame layer. */
export interface ShaderLayer extends BaseLayer {
  type: 'shader'
  /** Id of the `ShaderPreset` this layer renders. */
  presetId: string
  /** Current uniform values keyed by GLSL uniform name — hex strings for `color`, numbers for `float`. */
  uniformValues: Record<string, number | string>
  /** Audio drives per `float` uniform name (color uniforms aren't audio-modulatable). */
  uniformModulations?: Record<string, ShaderUniformDrive[]>
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
}

export type VisualizerLayer =
  | ImageLayer
  | VideoLayer
  | TextLayer
  | TimerLayer
  | SpecificLayer
  | CircularBarsLayer
  | ColorLayer
  | ShapeLayer
  | Text3DLayer
  | Object3DLayer
  | ShaderLayer

export type TextLikeLayer = TextLayer | TimerLayer

export const LAYER_TYPE_LABELS: Record<LayerType, string> = {
  image: 'Image',
  video: 'Video',
  text: 'Text',
  timer: 'Timer',
  specific: 'Effect',
  circularBars: 'Circular bars',
  color: 'Color',
  shape: 'Shape',
  text3d: '3D Text',
  object3d: '3D',
  shader: 'Shader',
}

export const SHAPE_KIND_LABELS: Record<ShapeKind, string> = {
  rectangle: 'Rectangle',
  circle: 'Circle',
  ellipse: 'Ellipse',
  triangle: 'Triangle',
  star: 'Star',
  hexagon: 'Hexagon',
  line: 'Line',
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

/** Default values for video layer controls (reset targets). */
export const VIDEO_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Video',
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
  muted: true,
  loop: true,
  syncToAudio: true,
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
  fontStyle: 'normal' as TextFontStyle,
  letterSpacing: 0,
  lineHeight: 1.3,
  textTransform: 'none' as TextTransform,
  textAlign: 'center' as TextAlign,
  strokeWidth: 0,
  strokeColor: '#000000',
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

function resolveFit(partial?: Partial<ImageLayer> | Partial<VideoLayer>): ImageFitMode {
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
  fontStyle: 'normal' as TextFontStyle,
  letterSpacing: 0,
  lineHeight: 1.3,
  textTransform: 'none' as TextTransform,
  textAlign: 'center' as TextAlign,
  strokeWidth: 0,
  strokeColor: '#000000',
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

export const SHAPE_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Shape',
  visible: true,
  opacity: 1,
  shape: 'rectangle' as ShapeKind,
  fillColor: '#8dba13',
  strokeColor: '#ffffff',
  strokeWidth: 0,
  width: 0.35,
  height: 0.35,
  cornerRadius: 16,
  starPoints: 5,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
} as const

/** First font id in `TEXT3D_FONTS` (see `utils/text3dFonts.ts`) — duplicated here as a literal to avoid a types → utils dependency. */
export const DEFAULT_TEXT3D_FONT_ID = 'helvetiker'

export const TEXT3D_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: '3D Text',
  visible: true,
  opacity: 1,
  text: 'Your text',
  fontId: DEFAULT_TEXT3D_FONT_ID,
  fontWeight: 'regular' as Text3DFontWeight,
  extrudeDepth: 25,
  bevelEnabled: true,
  bevelSize: 2.5,
  bevelSegments: 3,
  curveSegments: 8,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotationX: 0,
  rotationY: 25,
  rotationZ: 0,
  color: '#ffffff',
  shadingStyle: 'soft' as Text3DShadingStyle,
  emissiveColor: '#000000',
  emissiveIntensity: 0,
  perspectiveStrength: 0.35,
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

/** Defaults for newly inserted shader layers — presetId/uniformValues are supplied by the caller. */
export const SHADER_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: 'Shader',
  visible: true,
  opacity: 1,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
} as const

/** Defaults for newly inserted object3d layers — templateId/optionValues are supplied by the caller. */
export const OBJECT3D_LAYER_DEFAULTS = {
  ...BASE_LAYER_DEFAULTS,
  name: '3D',
  visible: true,
  opacity: 1,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotationX: 0,
  rotationY: 25,
  rotationZ: 0,
} as const

export function createImageLayer(partial?: Partial<ImageLayer>): ImageLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? IMAGE_LAYER_DEFAULTS.name),
    type: 'image',
    visible: partial?.visible ?? IMAGE_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? IMAGE_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? IMAGE_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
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

export function createVideoLayer(partial?: Partial<VideoLayer>): VideoLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? VIDEO_LAYER_DEFAULTS.name),
    type: 'video',
    visible: partial?.visible ?? VIDEO_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? VIDEO_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? VIDEO_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    videoUrl: partial?.videoUrl ?? null,
    fit: resolveFit(partial),
    scale: partial?.scale ?? VIDEO_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? VIDEO_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? VIDEO_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? VIDEO_LAYER_DEFAULTS.rotation,
    flipH: partial?.flipH ?? VIDEO_LAYER_DEFAULTS.flipH,
    flipV: partial?.flipV ?? VIDEO_LAYER_DEFAULTS.flipV,
    tint: partial?.tint ?? VIDEO_LAYER_DEFAULTS.tint,
    filmGrain: normalizeFilmGrain(partial?.filmGrain, VIDEO_LAYER_DEFAULTS.filmGrain),
    glitch: Math.min(0.01, Math.max(0, partial?.glitch ?? VIDEO_LAYER_DEFAULTS.glitch)),
    muted: partial?.muted ?? VIDEO_LAYER_DEFAULTS.muted,
    loop: partial?.loop ?? VIDEO_LAYER_DEFAULTS.loop,
    syncToAudio: partial?.syncToAudio ?? VIDEO_LAYER_DEFAULTS.syncToAudio,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [...VIDEO_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...VIDEO_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...VIDEO_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...VIDEO_LAYER_ANIMATION_DEFAULTS.opacity],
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
    ...resolveLayerAxisScale(partial),
    text: partial?.text ?? TEXT_LAYER_DEFAULTS.text,
    color: partial?.color ?? TEXT_LAYER_DEFAULTS.color,
    fontSize: partial?.fontSize ?? TEXT_LAYER_DEFAULTS.fontSize,
    fontFamily: partial?.fontFamily ?? TEXT_LAYER_DEFAULTS.fontFamily,
    fontWeight: partial?.fontWeight ?? TEXT_LAYER_DEFAULTS.fontWeight,
    fontStyle: partial?.fontStyle ?? TEXT_LAYER_DEFAULTS.fontStyle,
    letterSpacing: partial?.letterSpacing ?? TEXT_LAYER_DEFAULTS.letterSpacing,
    lineHeight: partial?.lineHeight ?? TEXT_LAYER_DEFAULTS.lineHeight,
    textTransform: partial?.textTransform ?? TEXT_LAYER_DEFAULTS.textTransform,
    textAlign: partial?.textAlign ?? TEXT_LAYER_DEFAULTS.textAlign,
    strokeWidth: partial?.strokeWidth ?? TEXT_LAYER_DEFAULTS.strokeWidth,
    strokeColor: partial?.strokeColor ?? TEXT_LAYER_DEFAULTS.strokeColor,
    shadowEnabled: partial?.shadowEnabled ?? TEXT_LAYER_DEFAULTS.shadowEnabled,
    shadowBlur: partial?.shadowBlur ?? TEXT_LAYER_DEFAULTS.shadowBlur,
    shadowColor: partial?.shadowColor ?? TEXT_LAYER_DEFAULTS.shadowColor,
    shadowOffsetX: partial?.shadowOffsetX ?? TEXT_LAYER_DEFAULTS.shadowOffsetX,
    shadowOffsetY: partial?.shadowOffsetY ?? TEXT_LAYER_DEFAULTS.shadowOffsetY,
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
    ...resolveLayerAxisScale(partial),
    placeholder: partial?.placeholder ?? TIMER_LAYER_DEFAULTS.placeholder,
    color: partial?.color ?? TIMER_LAYER_DEFAULTS.color,
    fontSize: partial?.fontSize ?? TIMER_LAYER_DEFAULTS.fontSize,
    fontFamily: partial?.fontFamily ?? TIMER_LAYER_DEFAULTS.fontFamily,
    fontWeight: partial?.fontWeight ?? TIMER_LAYER_DEFAULTS.fontWeight,
    fontStyle: partial?.fontStyle ?? TIMER_LAYER_DEFAULTS.fontStyle,
    letterSpacing: partial?.letterSpacing ?? TIMER_LAYER_DEFAULTS.letterSpacing,
    lineHeight: partial?.lineHeight ?? TIMER_LAYER_DEFAULTS.lineHeight,
    textTransform: partial?.textTransform ?? TIMER_LAYER_DEFAULTS.textTransform,
    textAlign: partial?.textAlign ?? TIMER_LAYER_DEFAULTS.textAlign,
    strokeWidth: partial?.strokeWidth ?? TIMER_LAYER_DEFAULTS.strokeWidth,
    strokeColor: partial?.strokeColor ?? TIMER_LAYER_DEFAULTS.strokeColor,
    shadowEnabled: partial?.shadowEnabled ?? TIMER_LAYER_DEFAULTS.shadowEnabled,
    shadowBlur: partial?.shadowBlur ?? TIMER_LAYER_DEFAULTS.shadowBlur,
    shadowColor: partial?.shadowColor ?? TIMER_LAYER_DEFAULTS.shadowColor,
    shadowOffsetX: partial?.shadowOffsetX ?? TIMER_LAYER_DEFAULTS.shadowOffsetX,
    shadowOffsetY: partial?.shadowOffsetY ?? TIMER_LAYER_DEFAULTS.shadowOffsetY,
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
    ...resolveLayerAxisScale(partial),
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

export function createShapeLayer(partial?: Partial<ShapeLayer>): ShapeLayer {
  const shape = partial?.shape ?? SHAPE_LAYER_DEFAULTS.shape
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? SHAPE_LAYER_DEFAULTS.name),
    type: 'shape',
    visible: partial?.visible ?? SHAPE_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? SHAPE_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? SHAPE_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    shape,
    fillColor: partial?.fillColor ?? SHAPE_LAYER_DEFAULTS.fillColor,
    strokeColor: partial?.strokeColor ?? SHAPE_LAYER_DEFAULTS.strokeColor,
    strokeWidth: partial?.strokeWidth ?? SHAPE_LAYER_DEFAULTS.strokeWidth,
    width: partial?.width ?? SHAPE_LAYER_DEFAULTS.width,
    height: partial?.height ?? SHAPE_LAYER_DEFAULTS.height,
    cornerRadius: partial?.cornerRadius ?? SHAPE_LAYER_DEFAULTS.cornerRadius,
    starPoints: Math.max(3, Math.min(12, Math.round(partial?.starPoints ?? SHAPE_LAYER_DEFAULTS.starPoints))),
    scale: partial?.scale ?? SHAPE_LAYER_DEFAULTS.scale,
    offsetX: partial?.offsetX ?? SHAPE_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? SHAPE_LAYER_DEFAULTS.offsetY,
    rotation: partial?.rotation ?? SHAPE_LAYER_DEFAULTS.rotation,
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
    ...resolveLayerAxisScale(partial),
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

export function createText3DLayer(partial?: Partial<Text3DLayer>): Text3DLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: clampLayerName(partial?.name ?? TEXT3D_LAYER_DEFAULTS.name),
    type: 'text3d',
    visible: partial?.visible ?? TEXT3D_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? TEXT3D_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? TEXT3D_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    text: partial?.text ?? TEXT3D_LAYER_DEFAULTS.text,
    fontId: partial?.fontId ?? TEXT3D_LAYER_DEFAULTS.fontId,
    fontWeight: partial?.fontWeight ?? TEXT3D_LAYER_DEFAULTS.fontWeight,
    extrudeDepth: partial?.extrudeDepth ?? TEXT3D_LAYER_DEFAULTS.extrudeDepth,
    bevelEnabled: partial?.bevelEnabled ?? TEXT3D_LAYER_DEFAULTS.bevelEnabled,
    bevelSize: partial?.bevelSize ?? TEXT3D_LAYER_DEFAULTS.bevelSize,
    bevelSegments: partial?.bevelSegments ?? TEXT3D_LAYER_DEFAULTS.bevelSegments,
    curveSegments: partial?.curveSegments ?? TEXT3D_LAYER_DEFAULTS.curveSegments,
    offsetX: partial?.offsetX ?? TEXT3D_LAYER_DEFAULTS.offsetX,
    offsetY: partial?.offsetY ?? TEXT3D_LAYER_DEFAULTS.offsetY,
    scale: partial?.scale ?? TEXT3D_LAYER_DEFAULTS.scale,
    rotationX: partial?.rotationX ?? TEXT3D_LAYER_DEFAULTS.rotationX,
    rotationY: partial?.rotationY ?? TEXT3D_LAYER_DEFAULTS.rotationY,
    rotationZ: partial?.rotationZ ?? TEXT3D_LAYER_DEFAULTS.rotationZ,
    color: partial?.color ?? TEXT3D_LAYER_DEFAULTS.color,
    shadingStyle: partial?.shadingStyle ?? TEXT3D_LAYER_DEFAULTS.shadingStyle,
    emissiveColor: partial?.emissiveColor ?? TEXT3D_LAYER_DEFAULTS.emissiveColor,
    emissiveIntensity: partial?.emissiveIntensity ?? TEXT3D_LAYER_DEFAULTS.emissiveIntensity,
    perspectiveStrength: partial?.perspectiveStrength ?? TEXT3D_LAYER_DEFAULTS.perspectiveStrength,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? { scale: [], position: [], rotation: [], opacity: [] },
  }
}

/** `presetId` (and normally `uniformValues`, seeded from the preset's uniform defs) must be supplied by the caller. */
export function createShaderLayer(partial: Partial<ShaderLayer> & { presetId: string }): ShaderLayer {
  return {
    id: partial.id ?? crypto.randomUUID(),
    name: clampLayerName(partial.name ?? SHADER_LAYER_DEFAULTS.name),
    type: 'shader',
    visible: partial.visible ?? SHADER_LAYER_DEFAULTS.visible,
    opacity: partial.opacity ?? SHADER_LAYER_DEFAULTS.opacity,
    locked: partial.locked ?? SHADER_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    presetId: partial.presetId,
    uniformValues: partial.uniformValues ?? {},
    uniformModulations: partial.uniformModulations,
    offsetX: partial.offsetX ?? SHADER_LAYER_DEFAULTS.offsetX,
    offsetY: partial.offsetY ?? SHADER_LAYER_DEFAULTS.offsetY,
    scale: partial.scale ?? SHADER_LAYER_DEFAULTS.scale,
    rotation: partial.rotation ?? SHADER_LAYER_DEFAULTS.rotation,
    paramModulations: partial.paramModulations,
    audioAnimation: partial.audioAnimation ?? { scale: [], position: [], rotation: [], opacity: [] },
  }
}

/** `templateId` (and normally `optionValues`, seeded from the template) must be supplied by the caller. */
export function createObject3DLayer(
  partial: Partial<Object3DLayer> & { templateId: string },
): Object3DLayer {
  return {
    id: partial.id ?? crypto.randomUUID(),
    name: clampLayerName(partial.name ?? OBJECT3D_LAYER_DEFAULTS.name),
    type: 'object3d',
    visible: partial.visible ?? OBJECT3D_LAYER_DEFAULTS.visible,
    opacity: partial.opacity ?? OBJECT3D_LAYER_DEFAULTS.opacity,
    locked: partial.locked ?? OBJECT3D_LAYER_DEFAULTS.locked,
    ...resolveLayerAxisScale(partial),
    templateId: partial.templateId,
    optionValues: partial.optionValues ?? {},
    text: partial.text,
    offsetX: partial.offsetX ?? OBJECT3D_LAYER_DEFAULTS.offsetX,
    offsetY: partial.offsetY ?? OBJECT3D_LAYER_DEFAULTS.offsetY,
    scale: partial.scale ?? OBJECT3D_LAYER_DEFAULTS.scale,
    rotationX: partial.rotationX ?? OBJECT3D_LAYER_DEFAULTS.rotationX,
    rotationY: partial.rotationY ?? OBJECT3D_LAYER_DEFAULTS.rotationY,
    rotationZ: partial.rotationZ ?? OBJECT3D_LAYER_DEFAULTS.rotationZ,
    paramModulations: partial.paramModulations,
    audioAnimation: partial.audioAnimation ?? { scale: [], position: [], rotation: [], opacity: [] },
  }
}

/** Geometry-affecting fields — the renderer rebuilds the 3D mesh when this changes. */
export function text3dLayerGeometryKey(layer: Text3DLayer): string {
  return [
    layer.text,
    layer.fontId,
    layer.fontWeight,
    layer.extrudeDepth,
    layer.bevelEnabled,
    layer.bevelSize,
    layer.bevelSegments,
    layer.curveSegments,
  ].join('|')
}

/** Read fit from layers saved before `fit` replaced `fullScreen`. */
export function imageLayerFit(layer: ImageLayer): ImageFitMode {
  if (layer.fit) return layer.fit
  const legacy = layer as ImageLayer & { fullScreen?: boolean }
  return legacy.fullScreen ? 'cover' : 'contain'
}

export function videoLayerFit(layer: VideoLayer): ImageFitMode {
  if (layer.fit) return layer.fit
  return 'contain'
}

export function textLayerContentKey(layer: TextLayer): string {
  return [
    layer.text,
    layer.color,
    layer.fontFamily,
    layer.fontWeight,
    layer.fontStyle,
    layer.letterSpacing,
    layer.lineHeight,
    layer.textTransform,
    layer.textAlign,
    layer.strokeWidth,
    layer.strokeColor,
    layer.shadowEnabled,
    layer.shadowBlur,
    layer.shadowColor,
    layer.shadowOffsetX,
    layer.shadowOffsetY,
  ].join('|')
}

export function timerLayerStyleKey(layer: TimerLayer): string {
  return [
    layer.color,
    layer.fontFamily,
    layer.fontWeight,
    layer.fontStyle,
    layer.letterSpacing,
    layer.lineHeight,
    layer.textTransform,
    layer.textAlign,
    layer.strokeWidth,
    layer.strokeColor,
    layer.shadowEnabled,
    layer.shadowBlur,
    layer.shadowColor,
    layer.shadowOffsetX,
    layer.shadowOffsetY,
    layer.placeholder,
  ].join('|')
}

export function timerLayerContentKey(layer: TimerLayer, trackSeconds: number): string {
  return `${timerLayerStyleKey(layer)}|${Math.max(0, Math.floor(trackSeconds))}`
}
