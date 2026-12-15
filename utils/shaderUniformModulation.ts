import type { ShaderLayer, ShaderUniformDrive } from '~/types/layers'
import type { ShaderPreset } from '~/types/shaderPreset'
import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import type { AudioReactiveState } from '~/types/visualizer'
import { getBandDriveValue } from '~/layers/shared/layerBandDrives'
import type { SpectrumBandHitTrackerStore } from '~/features/audio/spectrumBandHits'

/** Applies per-uniform audio drives (float uniforms only) on top of the layer's base uniform values. */
export function resolveShaderUniformValues(
  layer: Pick<ShaderLayer, 'uniformValues' | 'uniformModulations'>,
  preset: Pick<ShaderPreset, 'data'> | null,
  audio: AudioReactiveState,
  mix: number,
  bands: SpectrumFrequencyBand[] = [],
  bandHits: SpectrumBandHitTrackerStore | null = null,
  intensityAdd = 0,
): Record<string, number | string> {
  if (!preset) return layer.uniformValues

  const resolved: Record<string, number | string> = { ...layer.uniformValues }
  for (const def of preset.data.uniformDefs) {
    if (def.uniformType !== 'float') continue
    const drives = layer.uniformModulations?.[def.name]
    if (!drives?.length) continue

    const base = typeof resolved[def.name] === 'number'
      ? (resolved[def.name] as number)
      : (typeof def.defaultValue === 'number' ? def.defaultValue : 0)

    let value = base
    for (const { drive, amount } of drives as ShaderUniformDrive[]) {
      value += getBandDriveValue(drive, bands, bandHits, audio) * mix * amount
    }
    if (typeof def.min === 'number') value = Math.max(def.min, value)
    if (typeof def.max === 'number') value = Math.min(def.max, value)
    resolved[def.name] = value
  }

  if (preset.data.uniformDefs.some((def) => def.name === 'uIntensity' && def.uniformType === 'float')) {
    const intensityDef = preset.data.uniformDefs.find((def) => def.name === 'uIntensity' && def.uniformType === 'float')
    if (intensityDef) {
      const base = typeof resolved.uIntensity === 'number'
        ? resolved.uIntensity
        : (typeof intensityDef.defaultValue === 'number' ? intensityDef.defaultValue : 0)
      let value = base + intensityAdd
      if (typeof intensityDef.min === 'number') value = Math.max(intensityDef.min, value)
      if (typeof intensityDef.max === 'number') value = Math.min(intensityDef.max, value)
      resolved.uIntensity = value
    }
  }
  return resolved
}
