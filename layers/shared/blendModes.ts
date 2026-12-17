/**
 * Photoshop-style layer blend modes. Values are PixiJS v8 `BLEND_MODES` names, so the
 * compositor can assign them straight to a layer's display object.
 *
 * `normal`, `multiply`, `screen` and `add` are native GPU blends. Every other mode is an
 * "advanced" blend: PixiJS renders it as a filter that reads the pixels underneath, which
 * needs `pixi.js/advanced-blend-modes` loaded and the WebGL back buffer turned on.
 */
export type LayerBlendMode =
  | 'normal'
  | 'darken'
  | 'multiply'
  | 'color-burn'
  | 'linear-burn'
  | 'lighten'
  | 'screen'
  | 'color-dodge'
  | 'add'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'vivid-light'
  | 'linear-light'
  | 'pin-light'
  | 'hard-mix'
  | 'difference'
  | 'exclusion'
  | 'subtract'
  | 'divide'
  | 'saturation'
  | 'color'
  | 'luminosity'

export const DEFAULT_LAYER_BLEND_MODE: LayerBlendMode = 'normal'

/** Groups in the order Photoshop lists them; the UI draws a separator between groups. */
export const LAYER_BLEND_MODE_GROUPS: ReadonlyArray<
  ReadonlyArray<{ value: LayerBlendMode; label: string }>
> = [
  [{ value: 'normal', label: 'Normal' }],
  [
    { value: 'darken', label: 'Darken' },
    { value: 'multiply', label: 'Multiply' },
    { value: 'color-burn', label: 'Color Burn' },
    { value: 'linear-burn', label: 'Linear Burn' },
  ],
  [
    { value: 'lighten', label: 'Lighten' },
    { value: 'screen', label: 'Screen' },
    { value: 'color-dodge', label: 'Color Dodge' },
    { value: 'add', label: 'Linear Dodge (Add)' },
  ],
  [
    { value: 'overlay', label: 'Overlay' },
    { value: 'soft-light', label: 'Soft Light' },
    { value: 'hard-light', label: 'Hard Light' },
    { value: 'vivid-light', label: 'Vivid Light' },
    { value: 'linear-light', label: 'Linear Light' },
    { value: 'pin-light', label: 'Pin Light' },
    { value: 'hard-mix', label: 'Hard Mix' },
  ],
  [
    { value: 'difference', label: 'Difference' },
    { value: 'exclusion', label: 'Exclusion' },
    { value: 'subtract', label: 'Subtract' },
    { value: 'divide', label: 'Divide' },
  ],
  [
    { value: 'saturation', label: 'Saturation' },
    { value: 'color', label: 'Color' },
    { value: 'luminosity', label: 'Luminosity' },
  ],
]

const LAYER_BLEND_MODES = new Set<string>(
  LAYER_BLEND_MODE_GROUPS.flatMap((group) => group.map((mode) => mode.value)),
)

const NATIVE_BLEND_MODES = new Set<LayerBlendMode>(['normal', 'multiply', 'screen', 'add'])

export function isLayerBlendMode(value: unknown): value is LayerBlendMode {
  return typeof value === 'string' && LAYER_BLEND_MODES.has(value)
}

/** Unknown or missing values fall back to normal. */
export function resolveLayerBlendMode(value: unknown): LayerBlendMode {
  return isLayerBlendMode(value) ? value : DEFAULT_LAYER_BLEND_MODE
}

/** True when the mode needs a back-buffer read (PixiJS advanced blend filter). */
export function isAdvancedLayerBlendMode(mode: LayerBlendMode): boolean {
  return !NATIVE_BLEND_MODES.has(mode)
}
