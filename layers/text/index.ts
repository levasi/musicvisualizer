export {
  TEXT_LAYER_DEFAULTS,
  TEXT_LAYER_LABEL,
  TEXT_LAYER_PARAM_KEYS,
  createTextLayer,
  isTextAtFactoryDefaults,
  resetTextToFactory,
  textLayerContentKey,
  textLayersMatch,
  type TextLayer,
} from '@/layers/text/model'

export type {
  StyledTextLayerFields,
  TextAlign,
  TextFontStyle,
  TextTransform,
} from '@/layers/shared/textFields'
export { TEXT_TRANSFORM_LABELS } from '@/layers/shared/textFields'
export { TextLayerSettings } from '@/layers/text/Settings'