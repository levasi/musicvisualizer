import type { AudioReactiveState } from '~/types/visualizer'
import type {
  LayerAnimProperty,
  LayerAudioAnimation,
  LayerAudioDrive,
  VisualizerLayer,
} from '~/types/layers'
import {
  IMAGE_LAYER_ANIMATION_DEFAULTS,
  LAYER_ANIM_PROPERTIES,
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

export function layerAudioAnimationAtDefaults(layer: VisualizerLayer): boolean {
  const a = resolveLayerAudioAnimation(layer)
  const d = layer.type === 'image' || layer.type === 'video'
    ? IMAGE_LAYER_ANIMATION_DEFAULTS
    : TEXT_LAYER_ANIMATION_DEFAULTS
  return LAYER_ANIM_PROPERTIES.every(
    (p) => a[p].length === d[p].length && a[p].every((v, i) => v === d[p][i]),
  )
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

/** Combine selected drives (uses peak of active signals). */
export function combineAudioDrives(audio: AudioReactiveState, drives: LayerAudioDrive[]): number {
  if (!drives.length) return 0
  let peak = 0
  for (const drive of drives) {
    peak = Math.max(peak, getAudioDriveValue(audio, drive))
  }
  return peak
}

export function toggleLayerAnimDrive(
  layer: VisualizerLayer,
  prop: LayerAnimProperty,
  drive: LayerAudioDrive,
): LayerAudioAnimation {
  const current = resolveLayerAudioAnimation(layer)
  const list = [...current[prop]]
  const idx = list.indexOf(drive)
  if (idx >= 0) list.splice(idx, 1)
  else list.push(drive)
  return { ...layer.audioAnimation, [prop]: list }
}

export function resetLayerAudioAnimation(layer: VisualizerLayer): LayerAudioAnimation {
  const defaults = layer.type === 'image' || layer.type === 'video'
    ? IMAGE_LAYER_ANIMATION_DEFAULTS
    : TEXT_LAYER_ANIMATION_DEFAULTS
  return {
    scale: [...defaults.scale],
    position: [...defaults.position],
    rotation: [...defaults.rotation],
    opacity: [...defaults.opacity],
  }
}
