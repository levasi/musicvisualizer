import {
  createImageLayer,
  createTextLayer,
  type ImageLayer,
  type TextLayer,
  type VisualizerLayer,
} from '~/types/layers'
import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import {
  DEFAULT_SETTINGS,
  type VisualizerSettings,
} from '~/types/visualizer'
import { normalizeLayerParamModulations } from '~/utils/layerParamModulation'
import {
  DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG,
  DEFAULT_BAND_SENSITIVITY,
  MAX_SPECTRUM_BAND_HALF_WIDTH_LOG,
  MIN_SPECTRUM_BAND_HALF_WIDTH_LOG,
  normalizeBandSensitivity,
} from '~/utils/frequencySpectrum'

const MIN_SPECTRUM_HZ = 20
const MAX_SPECTRUM_HZ = 16_000

function normalizeFrequencyBand(
  band: Partial<SpectrumFrequencyBand>,
  index: number,
): SpectrumFrequencyBand {
  const centerRaw = Number(band.centerHz)
  const centerHz = Number.isFinite(centerRaw)
    ? Math.max(MIN_SPECTRUM_HZ, Math.min(MAX_SPECTRUM_HZ, Math.round(centerRaw)))
    : 440
  const name = typeof band.name === 'string' && band.name.trim()
    ? band.name.trim()
    : `Band ${index + 1}`
  const id = typeof band.id === 'string' && band.id.trim()
    ? band.id.trim()
    : `band-${index}`
  const sensitivity = normalizeBandSensitivity(band.sensitivity ?? DEFAULT_BAND_SENSITIVITY)
  return { id, name, centerHz, sensitivity }
}

function normalizeFrequencyBands(bands: unknown): SpectrumFrequencyBand[] {
  if (!Array.isArray(bands)) return []
  return bands.map((band, index) => normalizeFrequencyBand(band as Partial<SpectrumFrequencyBand>, index))
}

function normalizeLayer(layer: VisualizerLayer): VisualizerLayer {
  const paramModulations = normalizeLayerParamModulations(layer.type, layer.paramModulations)

  if (layer.type === 'image') {
    const img = layer as ImageLayer
    return {
      ...createImageLayer(img),
      id: img.id,
      imageUrl: img.imageUrl ?? null,
      paramModulations,
    }
  }
  if (layer.type === 'text') {
    const text = layer as TextLayer
    return {
      ...createTextLayer(text),
      id: text.id,
      paramModulations,
    }
  }
  return layer
}

/** Ensure every studio parameter and layer field is present before save/load. */
export function normalizeVisualizerSettings(
  input: Partial<VisualizerSettings> | VisualizerSettings,
): VisualizerSettings {
  const merged = {
    ...DEFAULT_SETTINGS,
    ...input,
    postFX: { ...DEFAULT_SETTINGS.postFX, ...input.postFX },
    camera: { ...DEFAULT_SETTINGS.camera, ...input.camera },
    timeline: { ...DEFAULT_SETTINGS.timeline, ...input.timeline },
  }

  return {
    ...merged,
    layers: (merged.layers ?? []).map(normalizeLayer),
    frequencyBands: normalizeFrequencyBands(merged.frequencyBands),
    spectrumBandHalfWidthLog: (() => {
      const raw = Number(merged.spectrumBandHalfWidthLog)
      const value = Number.isFinite(raw) ? raw : DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG
      return Math.max(
        MIN_SPECTRUM_BAND_HALF_WIDTH_LOG,
        Math.min(MAX_SPECTRUM_BAND_HALF_WIDTH_LOG, value),
      )
    })(),
    selectedLayerId:
      merged.selectedLayerId
      && (merged.layers ?? []).some(l => l.id === merged.selectedLayerId)
        ? merged.selectedLayerId
        : null,
  }
}
