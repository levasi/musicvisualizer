export {
  LIGHTS3D_COLOR_MODES,
  LIGHTS3D_COUNTED_TYPES,
  LIGHTS3D_LAYER_DEFAULTS,
  LIGHTS3D_LAYER_LABEL,
  LIGHTS3D_LAYER_PARAM_KEYS,
  LIGHTS3D_PARAM_RANGES,
  LIGHTS3D_SOURCELESS_TYPES,
  LIGHTS3D_STAGES,
  LIGHTS3D_STAGE_LABELS,
  LIGHTS3D_TYPES,
  LIGHTS3D_TYPE_LABELS,
  clampLights3DParam,
  createLights3DLayer,
  isLights3DAtFactoryDefaults,
  lights3dLayersMatch,
  resetLights3DToFactory,
  type Lights3DColorMode,
  type Lights3DLayer,
  type Lights3DParamRangeKey,
  type Lights3DStage,
  type Lights3DType,
} from '@/layers/lights3d/model'

export { Lights3DLayerSettings } from '@/layers/lights3d/Settings'
// The three.js renderer is intentionally not re-exported: it is loaded lazily.
