export {
  SPECTROGRAM_LAYER_DEFAULTS,
  SPECTROGRAM_LAYER_LABEL,
  SPECTROGRAM_LAYER_PARAM_KEYS,
  SPECTROGRAM_PARAM_RANGES,
  clampSpectrogramParam,
  createSpectrogramLayer,
  isSpectrogramAtFactoryDefaults,
  resetSpectrogramToFactory,
  spectrogramLayersMatch,
  type SpectrogramLayer,
  type SpectrogramParamRangeKey,
} from '@/layers/spectrogram/model'

export { SpectrogramLayerSettings } from '@/layers/spectrogram/Settings'
// The three.js field (field3d.ts) is not re-exported: it is loaded on demand by the renderer.
export {
  PixiSpectrogramRenderer,
  type SpectrogramFftContext,
  type SpectrogramTransform,
} from '@/layers/spectrogram/Renderer'
