export {
  DISCO_LIGHTS_BRIGHTNESS_MOD_GAIN,
  DISCO_LIGHTS_COLOR_MODES,
  DISCO_LIGHTS_LAYER_DEFAULTS,
  DISCO_LIGHTS_LAYER_LABEL,
  DISCO_LIGHTS_LAYER_PARAM_KEYS,
  DISCO_LIGHTS_PARAM_RANGES,
  clampDiscoLightsParam,
  createDiscoLightsLayer,
  discoLightsLayersMatch,
  isDiscoLightsAtFactoryDefaults,
  resetDiscoLightsToFactory,
  type DiscoLightsColorMode,
  type DiscoLightsLayer,
  type DiscoLightsParamRangeKey,
} from '@/layers/discoLights/model'

export { DiscoLightsLayerSettings } from '@/layers/discoLights/Settings'
export {
  PixiDiscoLightsRenderer,
  type DiscoLightsTransform,
} from '@/layers/discoLights/Renderer'
