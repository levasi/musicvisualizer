import type { LayerParamModulations } from '~/types/layerParamModulation'
import type { LayerBlendMode } from '~/layers/shared/blendModes'

export type LayerType =
  | 'image'
  | 'video'
  | 'text'
  | 'timer'
  | 'specific'
  | 'circularBars'
  | 'waveform'
  | 'stereoTrace'
  | 'color'
  | 'shape'
  | 'text3d'
  | 'object3d'
  | 'shader'
  | 'snow'
  | 'mist'
  | 'mist3d'
  | 'lights3d'
  | 'stars'
  | 'spectrogram'
  | 'cassette'
  | 'discoLights'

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
  /** How the layer mixes with the layers below it (Photoshop-style). Missing means normal. */
  blendMode?: LayerBlendMode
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

export const EMPTY_LAYER_AUDIO_ANIMATION: LayerAudioAnimation = {
  scale: [],
  position: [],
  rotation: [],
  opacity: [],
}
