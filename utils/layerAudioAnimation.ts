import type { AudioReactiveState } from '~/types/visualizer'
import type {
  LayerAnimProperty,
  LayerAudioDrive,
  VisualizerLayer,
} from '~/types/layers'
import {
  IMAGE_LAYER_ANIMATION_DEFAULTS,
  TEXT_LAYER_ANIMATION_DEFAULTS,
} from '~/types/layers'

export function resolveLayerAudioAnimation(layer: VisualizerLayer): Record<LayerAnimProperty, LayerAudioDrive[]> {
  const defaults = layer.type === 'image' || layer.type === 'video'
    ? IMAGE_LAYER_ANIMATION_DEFAULTS
    : TEXT_LAYER_ANIMATION_DEFAULTS
  const custom = layer.audioAnimation ?? {}
  return {
    scale: custom.scale ?? [...defaults.scale],
    position: custom.position ?? [...defaults.position],
    rotation: custom.rotation ?? [...defaults.rotation],
    opacity: custom.opacity ?? [...defaults.opacity],
  }
}

export function getAudioDriveValue(audio: AudioReactiveState, drive: LayerAudioDrive): number {
  switch (drive) {
    case 'kick':
      return Math.min(1, audio.kick + (audio.kickHit ? 0.35 : 0))
    case 'bass':
      return audio.bass
    case 'mids':
      return audio.mids
    case 'treble':
      return audio.treble
    case 'snare':
      return Math.min(1, audio.snare + (audio.snareHit ? 0.35 : 0))
    case 'hihat':
      return audio.hihat
    case 'beat':
      return audio.beat
    case 'volume':
      return audio.volume
    case 'transient':
      return audio.transient
    case 'vocals':
      return audio.vocals
    case 'energy':
      return audio.energy
    case 'mood':
      return audio.mood
    default:
      return 0
  }
}
