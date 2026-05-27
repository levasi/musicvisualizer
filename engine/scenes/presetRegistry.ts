import { CinematicPresetScene } from '~/engine/scenes/CinematicPresetScene'
import type { IPresetScene } from '~/engine/types'
import type { CinematicPreset } from '~/types/visualizer'

const CINEMATIC_IDS: CinematicPreset[] = [
  'neon-pulse',
  'liquid-bass',
  'dark-energy',
  'hologram',
  'dreamwave',
  'trap-nation',
  'cyber-glitch',
  'cosmic-space',
]

export function createPresetScene(id: CinematicPreset): IPresetScene {
  return new CinematicPresetScene(id)
}

export function listCinematicPresets(): CinematicPreset[] {
  return [...CINEMATIC_IDS]
}
