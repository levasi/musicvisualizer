export {
  STARS_LAYER_DEFAULTS,
  STARS_LAYER_LABEL,
  STARS_LAYER_PARAM_KEYS,
  STARS_MAX_COUNT,
  STARS_PARAM_RANGES,
  clampStarsParam,
  createStarsLayer,
  isStarsAtFactoryDefaults,
  resetStarsToFactory,
  starsLayersMatch,
  type StarsLayer,
  type StarsParamRangeKey,
} from '@/layers/stars/model'

export { StarsLayerSettings } from '@/layers/stars/Settings'
export {
  PixiStarsRenderer,
  type StarsTransform,
} from '@/layers/stars/Renderer'
