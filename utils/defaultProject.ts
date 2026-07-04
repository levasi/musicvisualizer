import { PROJECT_FILE_VERSION, type MusicVisualizerProject } from '~/types/project'
import {
  createImageLayer,
  createTextLayer,
  IMAGE_LAYER_ANIMATION_DEFAULTS,
  TEXT_LAYER_ANIMATION_DEFAULTS,
} from '~/types/layers'
import { DEFAULT_PARAM_AUDIO, type LayerParamModulation } from '~/types/layerParamModulation'
import { DEFAULT_SETTINGS, type VisualizerPreset } from '~/types/visualizer'

import { normalizeVisualizerSettings } from '~/utils/projectSettings'

export const DEFAULT_PROJECT_NAME = 'Starter project'
export const DEFAULT_PROJECT_PRESET: VisualizerPreset = 'neon-pulse'
export const DEFAULT_PROJECT_IMAGE_URL = '/images/starter-mountain.png'

const DEFAULT_IMAGE_LAYER_ID = 'default-image-layer'
const DEFAULT_TEXT_LAYER_ID = 'default-text-layer'
const DEFAULT_KICK_BAND_ID = 'default-kick-band'
const DEFAULT_HIHAT_BAND_ID = 'default-hihat-band'
const DEFAULT_SNARE_BAND_ID = 'default-snare-band'

function kickBandModulation(): LayerParamModulation {
  return {
    audio: {
      ...DEFAULT_PARAM_AUDIO,
      enabled: true,
      drives: [DEFAULT_KICK_BAND_ID],
    },
  }
}

function snareBandModulation(): LayerParamModulation {
  return {
    audio: {
      ...DEFAULT_PARAM_AUDIO,
      enabled: true,
      drives: [DEFAULT_SNARE_BAND_ID],
    },
  }
}

/** Blank canvas — default settings, no layers. Used by Create New Project. */
export function createEmptyProject(): MusicVisualizerProject {
  return {
    version: PROJECT_FILE_VERSION,
    name: 'Untitled project',
    savedAt: new Date().toISOString(),
    preset: DEFAULT_PROJECT_PRESET,
    settings: normalizeVisualizerSettings({
      ...DEFAULT_SETTINGS,
      layers: [],
      selectedLayerId: null,
    }),
    assets: {},
    audio: null,
  }
}

/** Curated studio snapshot for first visit when no template or saved project applies. */
export function createDefaultProject(): MusicVisualizerProject {
  const backgroundLayer = createImageLayer({
    id: DEFAULT_IMAGE_LAYER_ID,
    name: 'Mountain background',
    imageUrl: DEFAULT_PROJECT_IMAGE_URL,
    fit: 'cover',
    opacity: 1,
    paramModulations: {
      scale: kickBandModulation(),
    },
    audioAnimation: {
      scale: [...IMAGE_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...IMAGE_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...IMAGE_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: ['bass', 'energy'],
    },
  })

  const titleLayer = createTextLayer({
    id: DEFAULT_TEXT_LAYER_ID,
    name: 'Mountain is big',
    text: 'Mountain is big',
    color: '#ffffff',
    fontSize: 78,
    fontWeight: '700',
    offsetY: -0.06,
    paramModulations: {
      scale: snareBandModulation(),
    },
    audioAnimation: {
      scale: [...TEXT_LAYER_ANIMATION_DEFAULTS.scale],
      position: [...TEXT_LAYER_ANIMATION_DEFAULTS.position],
      rotation: [...TEXT_LAYER_ANIMATION_DEFAULTS.rotation],
      opacity: [...TEXT_LAYER_ANIMATION_DEFAULTS.opacity],
    },
  })

  const settings = normalizeVisualizerSettings({
    ...DEFAULT_SETTINGS,
    layers: [backgroundLayer, titleLayer],
    selectedLayerId: DEFAULT_IMAGE_LAYER_ID,
    sensitivity: 1.25,
    glowIntensity: 0.9,
    particleCount: 3072,
    frequencyBands: [
      {
        id: DEFAULT_KICK_BAND_ID,
        name: 'kick',
        centerHz: 124,
        sensitivity: 1,
      },
      {
        id: DEFAULT_SNARE_BAND_ID,
        name: 'snare',
        centerHz: 1100,
        sensitivity: 1,
      },
      {
        id: DEFAULT_HIHAT_BAND_ID,
        name: 'hihat',
        centerHz: 8700,
        sensitivity: 1,
      },
    ],
  })

  return {
    version: PROJECT_FILE_VERSION,
    name: DEFAULT_PROJECT_NAME,
    savedAt: new Date().toISOString(),
    preset: DEFAULT_PROJECT_PRESET,
    settings,
    assets: {},
    audio: null,
  }
}
