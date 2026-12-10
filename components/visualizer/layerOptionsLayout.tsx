'use client'

import type { ReactNode } from 'react'

/** Inner spacing for a single parameter row (slider + optional animation). */
export const layerParamGroupClassName = 'layer-param-group'

/** Spacing for non-grouped option blocks (fit, color, upload meta). */
export const layerOptionsSectionClassName = 'layer-options-section'

/** Expanded layer inspector surface — follows the active account theme. */
export const studioLayerOptionsSurfaceClassName = 'layer-options-surface'

/** Stack parameter groups with a single hairline between each — no double borders. */
export function layerOptionsDivideStackClassName(_studio = false) {
  return 'layer-options-divide'
}

/** Text label shown at the start of a layer field row. */
export function LayerFieldLabel({ children }: { children: ReactNode }) {
  return <span className="option-label">{children}</span>
}

// ─────────────────────────────────────────────────────────────────────────────
// Class names for layer field components (used by layer settings)
// ─────────────────────────────────────────────────────────────────────────────

/** Color field container. */
export const layerColorFieldClassName = 'layer-color-field studio-section-label'

/** Color field label row (with reset). */
export const layerColorFieldLabelClassName = 'layer-color-field-label'

/** Color field input row (swatch + hex). */
export const layerColorFieldRowClassName = 'layer-color-field-row'

/** Color swatch input. */
export const layerColorFieldSwatchClassName = 'layer-color-field-swatch'

/** Hex input in color field. */
export const layerColorFieldHexClassName = 'layer-color-field-hex'

/** Checkbox label. */
export const layerCheckboxLabelClassName = 'layer-checkbox-row-label'
