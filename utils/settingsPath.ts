import type { VisualizerSettings } from '~/types/visualizer'

export function getSettingsValue(settings: VisualizerSettings, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (!acc || typeof acc !== 'object') return undefined
    return (acc as Record<string, unknown>)[key]
  }, settings)
}

/** Build a nested partial suitable for `onUpdateSettings`. */
export function buildSettingsPatch(path: string, value: unknown): Partial<VisualizerSettings> {
  const keys = path.split('.').filter(Boolean)
  if (keys.length === 0) return {}

  let cursor: Record<string, unknown> = {}
  const root = cursor

  for (let i = 0; i < keys.length - 1; i++) {
    const next: Record<string, unknown> = {}
    cursor[keys[i]!] = next
    cursor = next
  }

  cursor[keys[keys.length - 1]!] = value
  return root as Partial<VisualizerSettings>
}
