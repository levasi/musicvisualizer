import { PROJECT_FILE_VERSION, type MusicVisualizerProject } from '~/types/project'
import { DEFAULT_SETTINGS, type VisualizerPreset } from '~/types/visualizer'

import { normalizeVisualizerSettings } from '~/features/project/projectSettings'

export const DEFAULT_PROJECT_NAME = 'Untitled project'
export const DEFAULT_PROJECT_PRESET: VisualizerPreset = 'neon-pulse'

/** Blank canvas — default settings, no layers. */
export function createEmptyProject(): MusicVisualizerProject {
  return {
    version: PROJECT_FILE_VERSION,
    name: DEFAULT_PROJECT_NAME,
    savedAt: new Date().toISOString(),
    preset: DEFAULT_PROJECT_PRESET,
    settings: normalizeVisualizerSettings({
      ...DEFAULT_SETTINGS,
      layers: [],
      selectedLayerId: null,
      selectedLayerIds: [],
    }),
    assets: {},
    audio: null,
  }
}

/** True when a project has no compositor layers (blank studio / unsaved empty file). */
export function isBlankStudioProject(project: MusicVisualizerProject): boolean {
  return (project.settings?.layers?.length ?? 0) === 0
}

